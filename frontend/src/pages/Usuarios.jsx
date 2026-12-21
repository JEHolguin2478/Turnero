import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { ROLES, useAuth } from "../lib/auth";
import { formatoHora } from "../lib/formato";
import { useSede } from "../lib/sede";
import { Cargando, Mensaje, Titulo } from "../components/ui";

const DESCRIPCION_ROL = {
  admin: "Todo: turnos, televisor, reportes y usuarios",
  operador: "Recepción, consultorio y televisor",
  pantalla: "Solo el televisor (nombre abreviado)",
};
const NUEVO = { usuario: "", nombre: "", rol: "operador", sede_id: "", password: "" };

function fechaCorta(valor) {
  if (!valor) return "Nunca";
  const [dia] = valor.split(" ");
  return `${dia.split("-").reverse().join("/")} ${formatoHora(valor)}`;
}

function SelectorRol({ id, value, onChange, disabled }) {
  return (
    <select id={id} className="campo" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      {Object.entries(ROLES).map(([rol, texto]) => (
        <option key={rol} value={rol}>{texto}</option>
      ))}
    </select>
  );
}

/** Sede del usuario. "Todas las sedes" = puede elegir la sede en cada equipo. */
function SelectorSedeUsuario({ id, value, onChange, rol }) {
  const { sedes } = useSede();
  if (rol === "admin") {
    return <p className="rounded-lg bg-slate-100 px-3 py-2.5 text-sm text-slate-600">El administrador ve todas las sedes.</p>;
  }
  return (
    <select id={id} className="campo" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">Todas las sedes</option>
      {sedes.map((s) => (
        <option key={s.id} value={s.id}>{s.nombre}</option>
      ))}
    </select>
  );
}
const AYUDA_SEDE = "Con una sede, el usuario solo ve y registra turnos de esa sede.";

/** Fila de un usuario con edición en línea. */
function FilaUsuario({ u, esYo, onGuardado, onError }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState({ nombre: u.nombre, rol: u.rol, sede_id: u.sede_id ?? "" });
  const [password, setPassword] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  async function ejecutar(fn, mensaje) {
    setOcupado(true);
    setAviso("");
    onError("");
    try {
      await fn();
      setAviso(mensaje);
      onGuardado();
      return true;
    } catch (e) {
      onError(e.message);
      return false;
    } finally {
      setOcupado(false);
    }
  }

  return (
    <li className={`py-4 ${u.activo ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-marca-50 font-bold text-marca-800">
          {u.nombre.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">
            {u.nombre} {esYo && <span className="text-xs font-normal text-slate-500">(tú)</span>}
          </p>
          <p className="text-sm text-slate-500">
            <code className="text-slate-700">{u.usuario}</code> · {ROLES[u.rol]} · {u.rol === "admin" ? "Todas las sedes" : u.sede ?? "Todas las sedes"} · último ingreso: {fechaCorta(u.ultimo_ingreso)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!u.activo && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">Inactivo</span>}
          {u.password_inicial && u.activo && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              Contraseña inicial
            </span>
          )}
        </div>
        <button type="button" className="btn-secundario px-3 py-1.5 text-sm" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
          {abierto ? "Cerrar" : "Editar"}
        </button>
      </div>

      {abierto && (
        <div className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 md:grid-cols-2">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              ejecutar(() => api.actualizarUsuario(u.id, datos), "Cambios guardados.");
            }}
          >
            <div>
              <label htmlFor={`nombre-${u.id}`} className="etiqueta">Nombre</label>
              <input id={`nombre-${u.id}`} className="campo" required minLength={2} maxLength={100}
                value={datos.nombre} onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))} />
            </div>
            <div>
              <label htmlFor={`rol-${u.id}`} className="etiqueta">Rol</label>
              <SelectorRol id={`rol-${u.id}`} value={datos.rol} disabled={esYo} onChange={(rol) => setDatos((d) => ({ ...d, rol }))} />
              <p className="mt-1 text-xs text-slate-500">{DESCRIPCION_ROL[datos.rol]}</p>
            </div>
            <div>
              <label htmlFor={`sede-${u.id}`} className="etiqueta">Sede</label>
              <SelectorSedeUsuario id={`sede-${u.id}`} rol={datos.rol} value={datos.sede_id}
                onChange={(sede_id) => setDatos((d) => ({ ...d, sede_id }))} />
              {datos.rol !== "admin" && <p className="mt-1 text-xs text-slate-500">{AYUDA_SEDE} Si la cambias, se cierra su sesión.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primario" disabled={ocupado}>Guardar</button>
              {!esYo && (
                <button type="button" className={u.activo ? "btn-peligro" : "btn-secundario"} disabled={ocupado}
                  onClick={() => ejecutar(() => api.actualizarUsuario(u.id, { activo: !u.activo }), u.activo ? "Usuario desactivado." : "Usuario activado.")}>
                  {u.activo ? "Desactivar" : "Activar"}
                </button>
              )}
            </div>
          </form>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              ejecutar(() => api.restablecerPassword(u.id, password), "Contraseña asignada. Entrégasela al usuario; se le pedirá cambiarla.").then((ok) => ok && setPassword(""));
            }}
          >
            <div>
              <label htmlFor={`pass-${u.id}`} className="etiqueta">Asignar contraseña nueva</label>
              <input id={`pass-${u.id}`} type="text" className="campo" required minLength={10} maxLength={200} autoComplete="off"
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 10 caracteres" />
              <p className="mt-1 text-xs text-slate-500">Úsalo si el usuario olvidó su contraseña. Se cierran sus sesiones abiertas.</p>
            </div>
            <button type="submit" className="btn-azul" disabled={ocupado}>Asignar contraseña</button>
          </form>
          {aviso && <div className="md:col-span-2"><Mensaje tipo="exito">{aviso}</Mensaje></div>}
        </div>
      )}
    </li>
  );
}

export default function Usuarios() {
  const { usuario } = useAuth();
  const [lista, setLista] = useState(null);
  const [nuevo, setNuevo] = useState(NUEVO);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    api.usuarios().then(setLista).catch((e) => setError(e.message));
  }, []);
  useEffect(cargar, [cargar]);

  async function crear(e) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    setExito("");
    try {
      const creado = await api.crearUsuario(nuevo);
      setExito(`Usuario "${creado.usuario}" creado. Entrégale su contraseña; al entrar se le pedirá cambiarla.`);
      setNuevo(NUEVO);
      cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const cambiar = (campo) => (e) => setNuevo((n) => ({ ...n, [campo]: e.target.value }));

  return (
    <>
      <Titulo titulo="Usuarios" descripcion="Crea cuentas, cambia roles, desactiva usuarios y asigna contraseñas nuevas." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        <form onSubmit={crear} className="tarjeta space-y-4 self-start">
          <h2 className="text-lg font-bold text-slate-900">Nuevo usuario</h2>
          <div>
            <label htmlFor="n-usuario" className="etiqueta">Usuario (para iniciar sesión)</label>
            <input id="n-usuario" className="campo" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9._\-]+" autoComplete="off"
              title="Letras sin tilde, números, punto, guion o guion bajo" value={nuevo.usuario} onChange={cambiar("usuario")} placeholder="ej.: recepcion.cota" />
          </div>
          <div>
            <label htmlFor="n-nombre" className="etiqueta">Nombre visible</label>
            <input id="n-nombre" className="campo" required minLength={2} maxLength={100} value={nuevo.nombre} onChange={cambiar("nombre")} placeholder="ej.: Recepción Sede Cota" />
          </div>
          <div>
            <label htmlFor="n-rol" className="etiqueta">Rol</label>
            <SelectorRol id="n-rol" value={nuevo.rol} onChange={(rol) => setNuevo((n) => ({ ...n, rol }))} />
            <p className="mt-1 text-xs text-slate-500">{DESCRIPCION_ROL[nuevo.rol]}</p>
          </div>
          <div>
            <label htmlFor="n-sede" className="etiqueta">Sede</label>
            <SelectorSedeUsuario id="n-sede" rol={nuevo.rol} value={nuevo.sede_id} onChange={(sede_id) => setNuevo((n) => ({ ...n, sede_id }))} />
            {nuevo.rol !== "admin" && <p className="mt-1 text-xs text-slate-500">{AYUDA_SEDE}</p>}
          </div>
          <div>
            <label htmlFor="n-password" className="etiqueta">Contraseña inicial</label>
            <input id="n-password" type="text" className="campo" required minLength={10} maxLength={200} autoComplete="off"
              value={nuevo.password} onChange={cambiar("password")} placeholder="Mínimo 10 caracteres" />
          </div>
          <button type="submit" className="btn-primario w-full" disabled={enviando}>
            {enviando ? "Creando…" : "Crear usuario"}
          </button>
        </form>

        <section className="tarjeta">
          <h2 className="text-lg font-bold text-slate-900">Usuarios registrados</h2>
          <div className="mt-3 space-y-2">
            <Mensaje>{error}</Mensaje>
            <Mensaje tipo="exito">{exito}</Mensaje>
          </div>
          {!lista ? (
            <Cargando />
          ) : (
            <ul className="divide-y divide-slate-100">
              {lista.map((u) => (
                <FilaUsuario key={u.id} u={u} esYo={u.id === usuario.id} onGuardado={cargar} onError={setError} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
