import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { usePolling } from "../lib/usePolling";
import { useSede } from "../lib/sede";
import { formatoHora, minutosDesde } from "../lib/formato";
import { Cargando, EstadoBadge, Mensaje, Titulo, Vacio } from "../components/ui";

// El consultorio elegido se recuerda por sede en este navegador.
const clave = (sedeId) => `turnero.consultorio.${sedeId}`;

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
      <Titulo titulo={`Consultorio · ${sede?.nombre ?? ""}`}descripcion="Llama a tus pacientes en orden y registra cómo terminó cada atención.">
        <div className="w-full sm:w-72">
          <label htmlFor="consultorio" className="etiqueta">Estoy atendiendo en</label>
          <select id="consultorio" className="campo" value={consultorioId} onChange={(e) => setConsultorioId(Number(e.target.value))}>
            {consultorios.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre} · {c.piso}</option>
            ))}
          </select>
        </div>
      </Titulo>

      <Mensaje>{error || fila.error}</Mensaje>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_minmax(0,380px)]">
        <section className="tarjeta self-start bg-gradient-to-br from-marca-800 to-marca-950 text-white">
          <p className="text-sm font-semibold uppercase tracking-wider text-marca-200">Paciente en atención</p>
          {actual ? (
            <>
              <p className="mt-2 text-7xl font-black tracking-tight">{actual.numero}</p>
              <p className="mt-2 text-2xl font-semibold">{actual.paciente_nombre}</p>
              <p className="text-marca-100">{actual.servicio}</p>
              <p className="mt-3 text-sm text-marca-200">
                Llamado a las {formatoHora(actual.llamado_en)} · {actual.llamadas} {actual.llamadas === 1 ? "llamado" : "llamados"} ·
                esperó {minutosDesde(actual.creado_en, new Date(actual.llamado_en.replace(" ", "T")).getTime())} min
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" className="btn-primario" disabled={ocupado}
                  onClick={() => accion(() => api.finalizar(actual.id, "atendido"))}>
                  Atendido
                </button>
                <button type="button" className="btn bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" disabled={ocupado}
                  onClick={() => accion(() => api.repetir(actual.id))}>
                  Repetir llamado
                </button>
                <button type="button" className="btn bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" disabled={ocupado}
                  onClick={() => accion(() => api.finalizar(actual.id, "ausente"))}>
                  No se presentó
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-2xl font-semibold">No hay nadie en atención</p>
              <p className="mt-1 text-marca-100">
                {espera.length ? `Hay ${espera.length} paciente(s) esperando.` : "La fila de este consultorio está vacía."}
              </p>
              <button type="button" className="btn-primario mt-6 px-6 py-3 text-lg" disabled={ocupado || !espera.length || !consultorioId}
                onClick={() => accion(() => api.llamarSiguiente(consultorioId))}>
                Llamar siguiente
              </button>
            </>
          )}
        </section>

        <div className="space-y-6">
          <section className="tarjeta">
            <h2 className="mb-3 text-lg font-bold text-slate-900">En espera ({espera.length})</h2>
            {fila.cargando ? (
              <Cargando />
            ) : espera.length === 0 ? (
              <Vacio>Nadie en espera.</Vacio>
            ) : (
              <ol className="space-y-2">
                {espera.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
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
            <h2 className="mb-3 text-lg font-bold text-slate-900">Finalizados hoy</h2>
            {finalizados.length === 0 ? (
              <Vacio>Todavía no hay atenciones finalizadas.</Vacio>
            ) : (
              <ul className="space-y-2">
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
