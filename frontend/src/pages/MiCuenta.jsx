import { useState } from "react";
import { api } from "../lib/api";
import { ROLES, useAuth } from "../lib/auth";
import { Mensaje, Titulo } from "../components/ui";

const VACIO = { actual: "", nueva: "", confirmacion: "" };

export default function MiCuenta() {
  const { usuario, setUsuario } = useAuth();
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    setError("");
    setExito("");
    if (form.nueva !== form.confirmacion) {
      setError("La contraseña nueva y su confirmación no coinciden.");
      return;
    }
    setEnviando(true);
    try {
      setUsuario(await api.cambiarMiPassword(form.actual, form.nueva));
      setForm(VACIO);
      setExito("Contraseña actualizada. Se cerraron tus sesiones en otros equipos.");
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Titulo titulo="Mi cuenta" descripcion={`${usuario.nombre} · usuario "${usuario.usuario}" · ${ROLES[usuario.rol]}`} />
      <form onSubmit={guardar} className="tarjeta max-w-md space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Cambiar contraseña</h2>
        {usuario.password_inicial && (
          <Mensaje tipo="info">Todavía usas la contraseña inicial. Escoge una propia de al menos 10 caracteres.</Mensaje>
        )}
        <div>
          <label htmlFor="actual" className="etiqueta">Contraseña actual</label>
          <input id="actual" type="password" className="campo" required autoComplete="current-password" value={form.actual} onChange={cambiar("actual")} />
        </div>
        <div>
          <label htmlFor="nueva" className="etiqueta">Contraseña nueva</label>
          <input id="nueva" type="password" className="campo" required minLength={10} maxLength={200} autoComplete="new-password" value={form.nueva} onChange={cambiar("nueva")} />
        </div>
        <div>
          <label htmlFor="confirmacion" className="etiqueta">Repite la contraseña nueva</label>
          <input id="confirmacion" type="password" className="campo" required minLength={10} maxLength={200} autoComplete="new-password" value={form.confirmacion} onChange={cambiar("confirmacion")} />
        </div>
        <Mensaje>{error}</Mensaje>
        <Mensaje tipo="exito">{exito}</Mensaje>
        <button type="submit" className="btn-primario w-full" disabled={enviando}>
          {enviando ? "Guardando…" : "Guardar contraseña"}
        </button>
      </form>
    </>
  );
}
