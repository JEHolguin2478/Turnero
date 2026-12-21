import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import sqlite3
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field


ROOT = Path(__file__).resolve().parent.parent
DATABASE = Path(os.environ.get("TURNERO_DATABASE", ROOT / "data" / "turnero.sqlite3"))
SESSION_LIFETIME = 12 * 60 * 60
PBKDF2_ITERATIONS = 600_000
DAILY_RESET_SECONDS = 24 * 60 * 60
RESET_CHECK_SECONDS = 60 * 60
EMPTY_STATE = {"current": None, "queue": [], "history": [], "nextNumber": 1}
PUBLIC_FILES = {
    "index.html",
    "lector.html",
    "televisor.html",
    "sede-68.html",
    "proyecto.html",
    "manifest.webmanifest",
    "pwa.js",
    "api-client.js",
    "service-worker.js",
    "assets/app-icon.svg",
    "assets/zonamedica-logo.png",
    "assets/doctora-zonamedica.jpg",
    "assets/doctor-zonamedica.jpg",
    "assets/medico-preventivo.jpg",
    "assets/medico-clinica.jpg",
    "assets/medico-mascarilla.jpg",
}
SITES = [
    ("sede-norte", "Sede Norte"),
    ("sede-68", "Sede 68"),
    ("sede-cota", "Sede Cota"),
    ("sede-americas", "Sede Américas"),
    ("sede-soledad", "Sede Soledad"),
]

app = FastAPI(title="API de NexoSalud | Zonamedica IPS", version="1.0.0")


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE, timeout=15)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 15000")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    with connect() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS sites (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                active INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                site_id TEXT NOT NULL REFERENCES sites(id),
                username TEXT NOT NULL,
                password_salt BLOB NOT NULL,
                password_hash BLOB NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                UNIQUE(site_id, username)
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash BLOB PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS site_state (
                site_id TEXT PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
                state_json TEXT NOT NULL
            );
            """
        )


@app.on_event("startup")
def startup() -> None:
    initialize_database()
    with connect() as connection:
        connection.executemany("INSERT OR IGNORE INTO sites(id, name) VALUES (?, ?)", SITES)
    reset_if_needed()
    reset_thread = threading.Thread(target=run_daily_reset_loop, name="turnero-daily-reset", daemon=True)
    reset_thread.start()


@app.middleware("http")
async def protect_api_responses(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
    return response


class LoginRequest(BaseModel):
    site_id: str = Field(min_length=1, max_length=50)
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)


class PatientRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    module: str = Field(min_length=1, max_length=100)
    floor: str = Field(min_length=1, max_length=30)
    service: str | None = Field(default=None, max_length=100)


def _session_user(authorization: str | None) -> sqlite3.Row:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inicia sesión para continuar.")
    token = authorization[7:].strip()
    if len(token) < 32:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="La sesión no es válida.")
    token_hash = hashlib.sha256(token.encode("utf-8")).digest()
    with connect() as connection:
        row = connection.execute(
            """
            SELECT users.id, users.site_id, users.username, sites.name AS site_name
            FROM sessions
            JOIN users ON users.id = sessions.user_id
            JOIN sites ON sites.id = users.site_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
              AND users.active = 1 AND sites.active = 1
            """,
            (token_hash, int(time.time())),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="La sesión venció. Inicia sesión nuevamente.")
    return row


def require_user(authorization: str | None = Header(default=None)) -> sqlite3.Row:
    return _session_user(authorization)


def get_state(connection: sqlite3.Connection, site_id: str) -> dict[str, Any]:
    row = connection.execute("SELECT state_json FROM site_state WHERE site_id = ?", (site_id,)).fetchone()
    if row is None:
        connection.execute(
            "INSERT INTO site_state(site_id, state_json) VALUES (?, ?)",
            (site_id, json.dumps(EMPTY_STATE)),
        )
        return dict(EMPTY_STATE)
    return json.loads(row["state_json"])


def save_state(connection: sqlite3.Connection, site_id: str, state: dict[str, Any]) -> None:
    connection.execute(
        "INSERT INTO site_state(site_id, state_json) VALUES (?, ?) "
        "ON CONFLICT(site_id) DO UPDATE SET state_json = excluded.state_json",
        (site_id, json.dumps(state, ensure_ascii=False)),
    )


def should_reset_state(state: dict[str, Any]) -> bool:
    last_reset = state.get("lastReset")
    if last_reset is None:
        return True
    try:
        last_reset = int(last_reset)
    except (TypeError, ValueError):
        return True
    return int(time.time()) - last_reset >= DAILY_RESET_SECONDS


def make_reset_state() -> dict[str, Any]:
    reset_state = dict(EMPTY_STATE)
    reset_state["lastReset"] = int(time.time())
    return reset_state


def reset_if_needed() -> None:
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        for site_id, _ in SITES:
            state = get_state(connection, site_id)
            if should_reset_state(state):
                save_state(connection, site_id, make_reset_state())


def run_daily_reset_loop() -> None:
    while True:
        try:
            reset_if_needed()
        except Exception:
            logging.exception("No se pudo ejecutar el reinicio automático del turnero.")
        time.sleep(RESET_CHECK_SECONDS)


@app.get("/api/sites")
def list_sites() -> list[dict[str, str]]:
    with connect() as connection:
        rows = connection.execute("SELECT id, name FROM sites WHERE active = 1 ORDER BY name").fetchall()
    return [{"id": row["id"], "name": row["name"]} for row in rows]


@app.post("/api/login")
def login(payload: LoginRequest) -> dict[str, str | int]:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT users.id, users.password_salt, users.password_hash, sites.name AS site_name
            FROM users JOIN sites ON sites.id = users.site_id
            WHERE users.site_id = ? AND users.username = ?
              AND users.active = 1 AND sites.active = 1
            """,
            (payload.site_id, payload.username.strip()),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sede, usuario o contraseña incorrectos.")
        password_hash = hashlib.pbkdf2_hmac(
            "sha256", payload.password.encode("utf-8"), row["password_salt"], PBKDF2_ITERATIONS
        )
        if not hmac.compare_digest(password_hash, row["password_hash"]):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sede, usuario o contraseña incorrectos.")
        token = secrets.token_urlsafe(48)
        expires_at = int(time.time()) + SESSION_LIFETIME
        connection.execute(
            "INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (hashlib.sha256(token.encode("utf-8")).digest(), row["id"], expires_at),
        )
    return {"token": token, "site_name": row["site_name"], "username": payload.username.strip(), "expires_at": expires_at}


@app.post("/api/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(user: sqlite3.Row = Depends(require_user), authorization: str = Header(default="")) -> None:
    token = authorization[7:].strip()
    with connect() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (hashlib.sha256(token.encode("utf-8")).digest(),))


@app.get("/api/state")
def read_state(user: sqlite3.Row = Depends(require_user)) -> dict[str, Any]:
    with connect() as connection:
        return get_state(connection, user["site_id"])


@app.post("/api/patients", status_code=status.HTTP_201_CREATED)
def add_patient(payload: PatientRequest, user: sqlite3.Row = Depends(require_user)) -> dict[str, Any]:
    name = payload.name.strip()
    module = payload.module.strip()
    floor = payload.floor.strip()
    if not name or not module or not floor:
        raise HTTPException(status_code=422, detail="Nombre, destino y piso son obligatorios.")
    patient: dict[str, Any]
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        state = get_state(connection, user["site_id"])
        known = [state["current"], *state["queue"], *state["history"]]
        largest_ticket = max(
            (
                int(match.group(1))
                for item in known
                if item
                for match in [re.match(r"^A-(\d+)$", str(item.get("ticket", "")))]
                if match
            ),
            default=0,
        )
        number = max(int(state.get("nextNumber", 1)), largest_ticket + 1, 1)
        patient = {
            "name": name,
            "ticket": f"A-{number:03d}",
            "module": module,
            "floor": floor,
        }
        if payload.service and payload.service.strip():
            patient["service"] = payload.service.strip()
        state["queue"].append(patient)
        state["nextNumber"] = number + 1
        save_state(connection, user["site_id"], state)
    return {"state": state, "patient": patient}


@app.post("/api/calls/next")
def call_next(user: sqlite3.Row = Depends(require_user)) -> dict[str, Any]:
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        state = get_state(connection, user["site_id"])
        if not state["queue"]:
            raise HTTPException(status_code=409, detail="No hay pacientes en espera.")
        if state["current"]:
            previous = dict(state["current"])
            previous.pop("service", None)
            state["history"].insert(0, previous)
        state["current"] = {**state["queue"].pop(0), "calledAt": int(time.time() * 1000)}
        state["history"] = state["history"][:20]
        save_state(connection, user["site_id"], state)
    return state


@app.post("/api/calls/repeat")
def repeat_call(user: sqlite3.Row = Depends(require_user)) -> dict[str, Any]:
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        state = get_state(connection, user["site_id"])
        if not state["current"]:
            raise HTTPException(status_code=409, detail="Todavía no hay un turno llamado.")
        state["current"]["calledAt"] = max(
            int(time.time() * 1000), int(state["current"].get("calledAt", 0)) + 1
        )
        save_state(connection, user["site_id"], state)
    return state


@app.post("/api/reset")
def reset_turner(user: sqlite3.Row = Depends(require_user)) -> dict[str, Any]:
    state = make_reset_state()
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        save_state(connection, user["site_id"], state)
    return state


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/")
def home() -> FileResponse:
    return FileResponse(ROOT / "index.html")


@app.get("/{requested_path:path}")
def public_file(requested_path: str) -> FileResponse:
    if requested_path not in PUBLIC_FILES:
        raise HTTPException(status_code=404, detail="No encontrado.")
    file_path = (ROOT / requested_path).resolve()
    if ROOT not in file_path.parents or not file_path.is_file():
        raise HTTPException(status_code=404, detail="No encontrado.")
    response = FileResponse(file_path)
    if requested_path == "service-worker.js":
        response.headers["Cache-Control"] = "no-cache"
    return response
