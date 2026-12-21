import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSede } from "../lib/sede";
import { Cargando, EstadoBadge, Mensaje, Titulo, Vacio } from "../components/ui";

const minutos = (valor) => (valor === null || valor === undefined ? "—" : `${valor} min`);

export default function Reportes() {
  const { sedes, sedeId } = useSede();
  const [fecha, setFecha] = useState("");
  const [alcance, setAlcance] = useState("todas"); // "todas" o el id de una sede
  const [reporte, setReporte] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async (f, sede) => {
    setCargando(true);
    setError("");
    try {
      const datos = await api.reporte(f, sede);
      setReporte(datos);
      if (!f) setFecha(datos.fecha);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar("", "todas");
  }, [cargar]);

  const tarjetas = reporte && [
    { titulo: "Turnos registrados", valor: reporte.total },
    { titulo: "Atendidos", valor: reporte.por_estado.atendido },
    { titulo: "Espera promedio", valor: minutos(reporte.tiempos.espera_promedio_min) },
    { titulo: "Atención promedio", valor: minutos(reporte.tiempos.atencion_promedio_min) },
  ];

  return (
    <>
      <Titulo titulo="Reportes" descripcion={reporte ? `${reporte.sede} · resumen de la jornada` : "Resumen de la jornada"}>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="alcance" className="etiqueta">Sede</label>
            <select id="alcance" className="campo" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
              <option value="todas">Todas las sedes</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}{s.id === sedeId ? " (este equipo)" : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fecha" className="etiqueta">Fecha</label>
            <input id="fecha" type="date" className="campo" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <button type="button" className="btn-azul" onClick={() => cargar(fecha, alcance)} disabled={cargando}>
            Consultar
          </button>
        </div>
      </Titulo>

      <Mensaje>{error}</Mensaje>
      {cargando && !reporte && <Cargando />}

      {reporte && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tarjetas.map((t) => (
              <div key={t.titulo} className="tarjeta">
                <p className="text-sm font-semibold text-slate-500">{t.titulo}</p>
                <p className="mt-1 text-3xl font-black text-marca-900">{t.valor}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_1fr]">
            <section className="tarjeta">
              <h2 className="mb-3 text-lg font-bold text-slate-900">Por estado</h2>
              <ul className="space-y-2">
                {Object.entries(reporte.por_estado).map(([estado, total]) => (
                  <li key={estado} className="flex items-center justify-between">
                    <EstadoBadge estado={estado} />
                    <span className="font-bold text-slate-800">{total}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-slate-500">Espera máxima: {minutos(reporte.tiempos.espera_maxima_min)}</p>
            </section>

            <section className="tarjeta overflow-x-auto">
              <h2 className="mb-3 text-lg font-bold text-slate-900">Por servicio</h2>
              {reporte.por_servicio.length === 0 ? (
                <Vacio>No hay turnos registrados en esta fecha.</Vacio>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 font-semibold">Servicio</th>
                      <th className="py-2 text-right font-semibold">Turnos</th>
                      <th className="py-2 text-right font-semibold">Atendidos</th>
                      <th className="py-2 text-right font-semibold">Espera promedio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reporte.por_servicio.map((s) => (
                      <tr key={s.servicio}>
                        <td className="py-2 font-medium text-slate-800">{s.servicio}</td>
                        <td className="py-2 text-right tabular-nums">{s.total}</td>
                        <td className="py-2 text-right tabular-nums">{s.atendidos}</td>
                        <td className="py-2 text-right tabular-nums">{minutos(s.espera_promedio_min)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
