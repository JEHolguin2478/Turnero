import argparse
import getpass
import hashlib
import secrets

ITERATIONS = 600_000
from api.app import SITES, connect, initialize_database


def initialize() -> None:
    initialize_database()
    with connect() as connection:
        connection.executemany("INSERT OR IGNORE INTO sites(id, name) VALUES (?, ?)", SITES)
    print("Sedes inicializadas:")
    for site_id, name in SITES:
        print(f"  {site_id}: {name}")


def add_user(site_id: str, username: str) -> None:
    with connect() as connection:
        site = connection.execute("SELECT id FROM sites WHERE id = ? AND active = 1", (site_id,)).fetchone()
        if site is None:
            raise SystemExit(f"No existe la sede '{site_id}'. Ejecuta primero: python -m api.manage init")
        if connection.execute(
            "SELECT 1 FROM users WHERE site_id = ? AND username = ?", (site_id, username)
        ).fetchone():
            raise SystemExit(f"El usuario '{username}' ya existe en {site_id}.")
        password = getpass.getpass("Contraseña (mínimo 12 caracteres): ")
        confirmation = getpass.getpass("Repite la contraseña: ")
        if len(password) < 12:
            raise SystemExit("La contraseña debe tener al menos 12 caracteres.")
        if password != confirmation:
            raise SystemExit("Las contraseñas no coinciden.")
        salt = secrets.token_bytes(16)
        password_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
        connection.execute(
            "INSERT INTO users(site_id, username, password_salt, password_hash) VALUES (?, ?, ?, ?)",
            (site_id, username, salt, password_hash),
        )
    print(f"Usuario '{username}' creado para {site_id}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Administración del API del Turnero Zonamedica.")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init", help="Crear la base de datos y las cinco sedes.")
    user_parser = commands.add_parser("add-user", help="Crear un usuario asociado a una sola sede.")
    user_parser.add_argument("--site", required=True, choices=[site_id for site_id, _ in SITES])
    user_parser.add_argument("--username", required=True)
    args = parser.parse_args()
    if args.command == "init":
        initialize()
    elif args.command == "add-user":
        add_user(args.site, args.username.strip())


if __name__ == "__main__":
    main()
