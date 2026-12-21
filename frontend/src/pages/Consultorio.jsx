import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { usePolling } from "../lib/usePolling";
import { SelectorSede, useSede } from "../lib/sede";
import { formatoHora, minutosDesde } from "../lib/formato";
import { Icono } from "../components/Iconos";
import { Cargando, EncabezadoTarjeta, EstadoBadge, Mensaje, Titulo, Vacio } from "../components/ui";

// El consultorio elegido se recuerda por sede en este navegador.
const clave = (sedeId) => `turnero.consultorio.${sedeId}`;
const BTN_CLARO = "btn bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20";

export default function Consultorio() {
  const { sede, sedeId } = useSede();
  const [consultorios, setConsultorios] = useState([]);
  const [consultorioId, setConsultorioId] = useState(0);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fila = usePolling(api.turnosDelDia, 3000, sedeId, Boolean(sedeId));

  useEffect(() => {
    if (!sedeId) return;
    setConsultorios([]);
    setConsultorioId(0);
    api
      .catalogos()
      .then(({ consultorios }) => {
        const guardado = Number(localStorage.getItem(clave(sedeId))) || 0;
        setConsultorios(consultorios);
        setConsultorioId(consultorios.some((c) => c.id === guardado) ? guardado : consultorios[0]?.id ?? 0);
      })
      .catch((e) => setError(e.message));
  }, [sedeId]);

  useEffect(() => {
    if (sedeId && consultorioId) localStorage.setItem(clave(sedeId), String(consultorioId));
  }, [sedeId, consultorioId]);

  const turnos = (fila.data?.turnos ?? []).filter((t) => t.consultorio_id === consultorioId);
  const actual = turnos.find((t) => t.estado === "llamado");
  const espera = turnos.filter((t) => t.estado === "espera");
  const finalizados = turnos.filter((t) => ["atendido", "ausente"].includes(t.estado)).reverse().slice(0, 8);

  async function accion(fn) {
    setOcupado(true);
    setError("");
    try {
      await fn();
      await fila.recargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <Titulo titulo={`Consultorio · ${sede?.nombre ?? ""}`} descripcion="Llama a tus pacientes en orden y registra cómo terminó cada atención.">
        <div className="flex flex-wrap items-end gap-3">
          <SelectorSede />
          <div className="w-full sm:w-72">
            <label htmlFor="consultorio" className="etiqueta">Estoy atendiendo en</label>
            <div className="relative">
              <Icono nombre="puerta" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select id="consultorio" className="campo pl-9" value={consultorioId} onChange={(e) => setConsultorioId(Number(e.target.value))}>
                {consultorios.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} · {c.piso}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Titulo>

      <Mensaje>{error || fila.error}</Mensaje>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_minmax(0,400px)]">
        <section className="relative flex min-h-[480px] flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-marca-900 via-marca-950 to-[#04142a] p-8 text-white shadow-lg">
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-marca-100">
            <span className={`h-2 w-2 rounded-full ${actual ? "animate-pulse bg-accion-500" : "bg-marca-200/60"}`} />
            Paciente en atención
          </span>

          {actual ? (
            <div className="flex flex-1 flex-col justify-center">
              <p className="text-[clamp(4rem,9vw,7rem)] font-black leading-none tracking-tight">{actual.numero}</p>
              <p className="mt-4 text-3xl font-semibold">{actual.paciente_nombre}</p>
              <p className="mt-1 text-lg text-marca-100">{actual.servicio}</p>
              <p className="mt-4 text-sm text-marca-200">
                Llamado a las {formatoHora(actual.llamado_en)} · {actual.llamadas} {actual.llamadas === 1 ? "llamado" : "llamados"} ·
                esperó {minutosDesde(actual.creado_en, new Date(actual.llamado_en.replace(" ", "T")).getTime())} min
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button type="button" className="btn-primario px-6 py-3" disabled={ocupado}
                  onClick={() => accion(() => api.finalizar(actual.id, "atendido"))}>
                  <Icono nombre="ok" /> Atendido
                </button>
                <button type="button" className={BTN_CLARO} disabled={ocupado} onClick={() => accion(() => api.repetir(actual.id))}>
                  <Icono nombre="repetir" /> Repetir llamado
                </button>
                <button type="button" className={BTN_CLARO} disabled={ocupado}
                  onClick={() => accion(() => api.finalizar(actual.id, "ausente"))}>
                  <Icono nombre="ausente" /> No se presentó
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <span className="grid h-24 w-24 place-items-center rounded-full bg-white/5 text-sky-300 ring-1 ring-white/10">
                <Icono nombre="consultorio" className="h-12 w-12" grosor={1.4} />
              </span>
              <p className="mt-6 text-3xl font-bold">No hay nadie en atención</p>
              <p className="mt-2 max-w-md text-marca-100">
                {espera.length
                  ? `Hay ${espera.length} ${espera.length === 1 ? "paciente esperando" : "pacientes esperando"}. Cuando estés listo, llama al siguiente.`
                  : "La fila de este consultorio está vacía. Cuando un paciente esté listo para pasar, haz clic en el botón."}
              </p>
              <button type="button" className="btn mt-8 bg-teal-500 px-8 py-3.5 text-lg text-white shadow-lg shadow-teal-900/40 hover:bg-teal-400 focus-visible:ring-teal-200/40"
                disabled={ocupado || !espera.length || !consultorioId} onClick={() => accion(() => api.llamarSiguiente(consultorioId))}>
                <Icono nombre="campana" className="h-6 w-6" /> Llamar siguiente
              </button>
              <p className="mt-3 text-sm text-marca-200">Llama al próximo paciente de la fila</p>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="tarjeta">
            <EncabezadoTarjeta icono="reloj" titulo={`En espera (${espera.length})`} />
            {fila.cargando ? (
              <Cargando />
            ) : espera.length === 0 ? (
              <Vacio icono="espera" titulo="Nadie en espera">Los pacientes asignados a este consultorio aparecerán aquí.</Vacio>
            ) : (
              <ol className="space-y-2">
                {espera.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <span className="text-xs font-bold text-slate-400">#{i + 1}</span>
                    <span className="font-black text-marca-800">{t.numero}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{t.paciente_nombre}</span>
                    <span className="text-xs text-slate-500">{minutosDesde(t.creado_en)} min</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="tarjeta">
            <EncabezadoTarjeta icono="ok" titulo="Finalizados hoy">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-semibold text-slate-600">{finalizados.length}</span>
            </EncabezadoTarjeta>
            {finalizados.length === 0 ? (
              <Vacio icono="lista" titulo="Todavía no hay atenciones finalizadas">Las consultas completadas hoy se registrarán aquí.</Vacio>
            ) : (
              <ul className="space-y-2.5">
                {finalizados.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 text-sm">
                    <span className="w-14 font-bold text-slate-700">{t.numero}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-600">{t.paciente_nombre}</span>
                    <EstadoBadge estado={t.estado} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
