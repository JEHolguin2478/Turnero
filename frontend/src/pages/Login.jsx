import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Mensaje } from "../components/ui";

export default function Login() {
  const { entrar, aviso } = useAuth();
  const [form, setForm] = useState({ usuario: "", password: "" });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [verPassword, setVerPassword] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const revisarMayusculas = (e) => setMayusculas(Boolean(e.getModifierState?.("CapsLock")));

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      await entrar({ usuario: form.usuario.trim(), password: form.password });
    } catch (err) {
      setError(err.message);
      setForm((f) => ({ ...f, password: "" }));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-marca-900 lg:block">
        <img src="./doctora-zonamedica.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="text-sm font-semibold uppercase tracking-widest text-accion-100">Zonamedica IPS</p>
          <h1 className="mt-2 text-4xl font-bold">Turnero Ocupacional</h1>
          <p className="mt-3 max-w-md text-lg text-marca-100">
            Registro de pacientes, fila por consultorio y llamado en el televisor de la sala.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 p-6">
        <form onSubmit={enviar} className="tarjeta w-full max-w-md space-y-4 p-8">
          <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-12 w-auto" />
          <div>
            <h2 className="text-2xl font-bold text-marca-900">Iniciar sesión</h2>
            <p className="mt-1 text-sm text-slate-600">Entra con tu usuario y contraseña.</p>
          </div>

          <Mensaje tipo="info">{aviso}</Mensaje>

          <div>
            <label htmlFor="usuario" className="etiqueta">Usuario</label>
            <input id="usuario" className="campo" autoComplete="username" autoCapitalize="none" maxLength={80} required autoFocus
              value={form.usuario} onChange={cambiar("usuario")} />
          </div>
          <div>
            <label htmlFor="password" className="etiqueta">Contraseña</label>
            <input id="password" type={verPassword ? "text" : "password"} className="campo" autoComplete="current-password"
              maxLength={200} required value={form.password} onChange={cambiar("password")}
              onKeyUp={revisarMayusculas} onKeyDown={revisarMayusculas} />
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={verPassword} onChange={(e) => setVerPassword(e.target.checked)} />
              Mostrar contraseña
            </label>
            {mayusculas && (
              <p className="mt-1 text-sm font-semibold text-amber-700">Bloq Mayús está activado.</p>
            )}
          </div>

          <Mensaje>{error}</Mensaje>

          <button type="submit" className="btn-primario w-full py-3" disabled={enviando}>
            {enviando ? "Verificando…" : "Ingresar"}
          </button>
          <p className="text-center text-sm">
            <Link to="/proyecto-publico" className="font-semibold text-marca-600 hover:underline">
              Ver la presentación del proyecto
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
}
