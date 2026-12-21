import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { usePolling } from "../lib/usePolling";
import { useSede } from "../lib/sede";
import { formatoHora, minutosDesde } from "../lib/formato";
import { Cargando, EstadoBadge, Mensaje, Titulo, Vacio } from "../components/ui";

const VACIO = { paciente_nombre: "", cedula: "", servicio_id: "", consultorio_id: "" };

export default function Recepcion() {
  const [catalogos, setCatalogos] = useState(null);
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState("");
  const [asignado, setAsignado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const { sede, sedeId } = useSede();
  const fila = usePolling(api.turnosDelDia, 4000, sedeId, Boolean(sedeId));

  // Los consultorios dependen de la sede: al cambiarla se recargan y se limpia la selección.
  useEffect(() => {
    if (!sedeId) return;
    setCatalogos(null);
    setAsignado(null);
    setForm((f) => ({ ...f, consultorio_id: "" }));
    api.catalogos().then(setCatalogos).catch((e) => setError(e.message));
  }, [sedeId]);

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  async function registrar(e) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      // La cédula solo se valida aquí por formato: no se envía ni se guarda.
      const turno = await api.registrarTurno({
        paciente_nombre: form.paciente_nombre,
        servicio_id: Number(form.servicio_id),
        consultorio_id: Number(form.consultorio_id),
      });
      setAsignado(turno);
      setForm((f) => ({ ...VACIO, consultorio_id: f.consultorio_id }));
      fila.recargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function cancelar(turno) {
    if (!window.confirm(`¿Cancelar el turno ${turno.numero} de ${turno.paciente_nombre}?`)) return;
    try {
      await api.cancelar(turno.id);
      fila.recargar();
    } catch (err) {
      setError(err.message);
    }
  }

  const enEspera = fila.data?.turnos.filter((t) => t.estado === "espera") ?? [];
  const enAtencion = fila.data?.turnos.filter((t) => t.estado === "llamado") ?? [];

  return (
    <>
      <Titulo titulo={`Recepción · ${sede?.nombre ?? ""}`} descripcion="Registra al paciente y asígnale un turno para el consultorio que corresponde." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-6">
          <form onSubmit={registrar} className="tarjeta space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Nuevo turno</h2>
            {!catalogos && !error && <Cargando />}

            <div>
              <label htmlFor="nombre" className="etiqueta">Nombre completo</label>
              <input id="nombre" className="campo" required minLength={3} maxLength={100} autoComplete="off"
                value={form.paciente_nombre} onChange={cambiar("paciente_nombre")} placeholder="Ej.: Laura Gómez Ruiz" />
            </div>
            <div>
              <label htmlFor="cedula" className="etiqueta">
                Número de cédula <span className="font-normal text-slate-500">(opcional)</span>
              </label>
              <input id="cedula" className="campo" inputMode="numeric" pattern="\d{6,10}" maxLength={10} autoComplete="off"
                title="Entre 6 y 10 dígitos, sin puntos" value={form.cedula} onChange={cambiar("cedula")} />
              <p className="mt-1 text-xs text-slate-500">Solo se revisa el formato. La cédula no se envía ni se guarda.</p>
            </div>
            <div>
              <label htmlFor="servicio" className="etiqueta">Servicio</label>
              <select id="servicio" className="campo" required value={form.servicio_id} onChange={cambiar("servicio_id")}>
                <option value="" disabled>Selecciona el servicio</option>
                {catalogos?.servicios.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="consultorio" className="etiqueta">Consultorio de destino</label>
              <select id="consultorio" className="campo" required value={form.consultorio_id} onChange={cambiar("consultorio_id")}>
                <option value="" disabled>Selecciona el consultorio</option>
                {catalogos?.consultorios.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} · {c.piso}</option>
                ))}
              </select>
            </div>

            <Mensaje>{error}</Mensaje>
            <button type="submit" className="btn-primario w-full py-3" disabled={enviando || !catalogos}>
              {enviando ? "Asignando…" : "Asignar turno"}
            </button>
          </form>

          {asignado && (
            <div className="tarjeta border-accion-100 bg-accion-50" role="status">
              <p className="text-sm font-semibold text-accion-700">Turno asignado</p>
              <p className="mt-1 text-5xl font-black tracking-tight text-marca-900">{asignado.numero}</p>
              <p className="mt-2 font-semibold text-slate-800">{asignado.paciente_nombre}</p>
              <p className="text-sm text-slate-600">
                {asignado.servicio} · {asignado.consultorio} · {asignado.piso}
              </p>
              <p className="mt-3 text-sm text-slate-600">Indícale al paciente que espere su llamado en el televisor.</p>
            </div>
          )}
        </div>

        <section className="tarjeta">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Sala de espera</h2>
            <span className="rounded-full bg-marca-50 px-3 py-1 text-sm font-semibold text-marca-800">
              {enEspera.length} en espera · {enAtencion.length} en atención
            </span>
          </div>
          <Mensaje>{fila.error}</Mensaje>
          {fila.cargando ? (
            <Cargando />
          ) : enEspera.length + enAtencion.length === 0 ? (
            <Vacio>No hay pacientes en espera.</Vacio>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...enAtencion, ...enEspera].map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="w-16 text-lg font-black text-marca-800">{t.numero}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{t.paciente_nombre}</p>
                    <p className="text-sm text-slate-500">
                      {t.servicio} · {t.consultorio} · llegó {formatoHora(t.creado_en)} ({minutosDesde(t.creado_en)} min)
                    </p>
                  </div>
                  <EstadoBadge estado={t.estado} />
                  {t.estado === "espera" && (
                    <button type="button" className="btn-peligro px-3 py-1.5 text-sm" onClick={() => cancelar(t)}>
                      Cancelar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
