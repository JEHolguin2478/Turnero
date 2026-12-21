// Cliente del API PHP. En producción el API está en ../api respecto a /Turnero/app/.
const BASE = import.meta.env.DEV ? "/api" : new URL("../api", window.location.href).pathname;
const TOKEN_KEY = "turnero.token";
const SEDE_KEY = "turnero.sede";

export const sesion = {
  get token() {
    return sessionStorage.getItem(TOKEN_KEY);
  },
  set token(valor) {
    if (valor) sessionStorage.setItem(TOKEN_KEY, valor);
    else sessionStorage.removeItem(TOKEN_KEY);
  },
  /** Sede en la que trabaja este equipo; se recuerda en el navegador. */
  get sede() {
    return localStorage.getItem(SEDE_KEY) ?? "";
  },
  set sede(valor) {
    localStorage.setItem(SEDE_KEY, valor);
  },
};

/** Se dispara cuando el servidor responde 401: la sesión venció. */
export const SESION_VENCIDA = "turnero:sesion-vencida";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body, sede } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (sesion.token) headers.Authorization = `Bearer ${sesion.token}`;
  const sedeEnviada = sede ?? sesion.sede;
  if (sedeEnviada) headers["X-Sede"] = sedeEnviada;

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor. Verifica que Apache esté encendido en XAMPP.");
  }

  if (response.status === 204) return null;
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Respuesta sin JSON (por ejemplo, un error de Apache).
  }
  if (!response.ok) {
    if (response.status === 401 && path !== "/login") {
      sesion.token = null;
      window.dispatchEvent(new Event(SESION_VENCIDA));
    }
    throw new ApiError(response.status, data?.detail ?? `Error del servidor (${response.status}).`);
  }
  return data;
}

const post = (path, body) => request(path, { method: "POST", body });

export const api = {
  login: (datos) => post("/login", datos),
  logout: () => post("/logout"),
  yo: () => request("/me"),
  cambiarMiPassword: (actual, nueva) => post("/me/password", { actual, nueva }),

  sedes: () => request("/sedes"),
  catalogos: () => request("/catalogos"),
  turnosDelDia: () => request("/turnos"),
  registrarTurno: (datos) => post("/turnos", datos),
  llamarSiguiente: (consultorioId) => post(`/consultorios/${consultorioId}/llamar-siguiente`),
  repetir: (id) => post(`/turnos/${id}/repetir`),
  finalizar: (id, resultado) => post(`/turnos/${id}/finalizar`, { resultado }),
  cancelar: (id) => post(`/turnos/${id}/cancelar`),
  pantalla: () => request("/pantalla"),
  /** sede: id de una sede o "todas". */
  reporte: (fecha, sede) => request(`/reportes${fecha ? `?fecha=${encodeURIComponent(fecha)}` : ""}`, { sede }),

  dashboard: () => request("/dashboard"),
  usuarios: () => request("/usuarios"),
  crearUsuario: (datos) => post("/usuarios", datos),
  actualizarUsuario: (id, datos) => post(`/usuarios/${id}`, datos),
  restablecerPassword: (id, password) => post(`/usuarios/${id}/password`, { password }),
};
