import { useEffect, useId, useState } from "react";
import { api } from "../lib/api";
import { usePolling } from "../lib/usePolling";
import { Icono } from "../components/Iconos";
import { Cargando, Mensaje, Vacio } from "../components/ui";

const fechaLarga = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
const horaCorta = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit" });
const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const min = (v) => (v === null || v === undefined ? "—" : `${Math.round(v)} min`);
const pct = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

const ESTADOS = [
  { clave: "atendido", texto: "Atendidos", color: "#16a06a" },
  { clave: "espera", texto: "En espera", color: "#f0b429" },
  { clave: "llamado", texto: "En atención", color: "#3b82d6" },
  { clave: "ausente", texto: "No se presentó", color: "#9b5de5" },
  { clave: "cancelado", texto: "Cancelados", color: "#ef4f5a" },
];
const COLORES_SEDE = ["#2f78c4", "#16a06a", "#1fb5c1", "#6b7a90", "#7c6fd6"];

// ---------------------------------------------------------------------------

/** Mini gráfica de línea con área degradada y punto final. */
function Sparkline({ valores, color }) {
  const id = useId();
  const puntos = valores.map((v, i) => [i, v]).filter(([, v]) => v !== null);
  if (puntos.length < 2) {
    return (
      <svg viewBox="0 0 120 44" className="h-11 w-28" aria-hidden="true">
        <line x1="4" y1="30" x2="116" y2="30" stroke={color} strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      </svg>
    );
  }
  const xs = puntos.map(([i]) => i);
  const ys = puntos.map(([, v]) => v);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const px = (x) => 4 + ((x - x0) / (x1 - x0 || 1)) * 112;
  const py = (y) => (y1 === y0 ? 24 : 38 - ((y - y0) / (y1 - y0)) * 30);
  const linea = puntos.map(([x, y], k) => `${k ? "L" : "M"}${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(" ");
  const [ux, uy] = puntos[puntos.length - 1];
  return (
    <svg viewBox="0 0 120 44" className="h-11 w-28 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${linea} L${px(ux).toFixed(1)},44 L${px(x0).toFixed(1)},44 Z`} fill={`url(#${id})`} />
      <path d={linea} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={px(ux)} cy={py(uy)} r="3.5" fill={color} stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

function Kpi({ titulo, valor, icono, tono, tendencia, serie, color }) {
  const tonos = {
    azul: "bg-marca-50 text-marca-600",
    verde: "bg-accion-50 text-accion-600",
    gris: "bg-slate-100 text-slate-600",
    cielo: "bg-sky-50 text-sky-600",
  };
  return (
    <div className="tarjeta flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[15px] font-semibold text-slate-600">{titulo}</p>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tonos[tono]}`}>
          <Icono nombre={icono} className="h-5 w-5" />
        </span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="text-4xl font-bold tracking-tight text-marca-950 tabular-nums">{valor}</p>
        <Sparkline valores={serie} color={color} />
      </div>
      <p className="-mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-slate-500">
        {tendencia.icono && <Icono nombre={tendencia.icono} className={`h-4 w-4 ${tendencia.clase}`} />}
        {tendencia.dato && <span className={`font-semibold ${tendencia.clase}`}>{tendencia.dato}</span>}
        <span>{tendencia.texto}</span>
      </p>
    </div>
  );
}

/** Dona de estados dibujada con trazos de círculo (stroke-dasharray). */
function Dona({ segmentos, total }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let acumulado = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label="Distribución de turnos por estado">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#eef2f6" strokeWidth="18" />
      {total > 0 &&
        segmentos.filter((s) => s.valor > 0).map((s) => {
          const largo = (s.valor / total) * c;
          const arco = (
            <circle key={s.clave} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="18"
              strokeDasharray={`${largo} ${c - largo}`} strokeDashoffset={-acumulado} />
          );
          acumulado += largo;
          return arco;
        })}
    </svg>
  );
}

function Barra({ valor, total, color, alto = "h-2.5" }) {
  return (
    <div className={`${alto} w-full overflow-hidden rounded-full bg-slate-100`}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct(valor, total)}%`, backgroundColor: color }} />
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function Dashboard() {
  const { data, error, cargando } = usePolling(api.dashboard, 10000);
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const encabezado = (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-marca-950">Dashboard principal · Resumen de operación</h1>
        <p className="mt-1.5 text-[15px] text-slate-500">
          Vista consolidada en tiempo real de la atención y el flujo de pacientes en todas las sedes.
        </p>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] shadow-xs">
        <Icono nombre="calendario" className="h-5 w-5 text-slate-500" />
        <span className="font-medium text-slate-800">
          Hoy: {capitalizar(fechaLarga.format(ahora))} · {horaCorta.format(ahora)}
        </span>
        <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
          error ? "bg-red-50 text-red-700" : "bg-accion-50 text-accion-700"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${error ? "bg-red-500" : "animate-pulse bg-accion-500"}`} />
          {error ? "Sin conexión" : "En vivo"}
        </span>
      </div>
    </div>
  );

  if (!data) {
    return (
      <>
        {encabezado}
        <Mensaje>{error}</Mensaje>
        {cargando && <Cargando texto="Cargando el resumen de hoy…" />}
      </>
    );
  }

  const { por_estado: est, tiempos: t, series } = data;
  // La serie llega hasta la hora actual; los conteos sin registros cuentan como 0.
  const horaActual = ahora.getHours();
  const recortar = (serie, conteo) =>
    serie.map((v, i) => (series.horas[i] > horaActual ? null : conteo ? v ?? 0 : v));

  const cambioTurnos = data.total_ayer ? pct(data.total - data.total_ayer, data.total_ayer) : null;
  const difEspera = t.espera_promedio_min !== null && t.espera_promedio_ayer_min !== null
    ? Math.round(t.espera_promedio_min - t.espera_promedio_ayer_min) : null;
  const difAtencion = t.atencion_promedio_min !== null && t.atencion_promedio_ayer_min !== null
    ? Math.round(t.atencion_promedio_min - t.atencion_promedio_ayer_min) : null;
  const neutro = { texto: "Sin datos de ayer para comparar" };

  const kpis = [
    {
      titulo: "Turnos registrados", valor: data.total, icono: "ticket", tono: "azul", color: "#2f78c4",
      serie: recortar(series.registrados, true),
      tendencia: cambioTurnos === null ? neutro : {
        icono: cambioTurnos >= 0 ? "sube" : "baja", clase: cambioTurnos >= 0 ? "text-accion-600" : "text-red-600",
        dato: `${cambioTurnos >= 0 ? "+" : ""}${cambioTurnos}%`, texto: "vs. ayer a esta hora",
      },
    },
    {
      titulo: "Pacientes atendidos", valor: est.atendido, icono: "pacienteOk", tono: "verde", color: "#16a06a",
      serie: recortar(series.atendidos, true),
      tendencia: data.total
        ? { icono: "sube", clase: "text-accion-600", dato: `${pct(est.atendido, data.total)}%`, texto: "de los turnos del día" }
        : { texto: "Todavía no hay turnos hoy" },
    },
    {
      titulo: "Espera promedio", valor: min(t.espera_promedio_min), icono: "reloj", tono: "gris", color: "#16a06a",
      serie: recortar(series.espera, false),
      tendencia: difEspera === null ? neutro : {
        icono: difEspera <= 0 ? "baja" : "sube", clase: difEspera <= 0 ? "text-accion-600" : "text-red-600",
        dato: `${difEspera > 0 ? "+" : ""}${difEspera} min`, texto: "vs. ayer",
      },
    },
    {
      titulo: "Atención promedio", valor: min(t.atencion_promedio_min), icono: "consultorio", tono: "cielo", color: "#2f78c4",
      serie: recortar(series.atencion, false),
      tendencia: difAtencion === null ? neutro : Math.abs(difAtencion) < 1
        ? { icono: "ok", clase: "text-accion-600", texto: "Estable frente a ayer" }
        : { icono: difAtencion < 0 ? "baja" : "sube", clase: difAtencion < 0 ? "text-accion-600" : "text-amber-600",
            dato: `${difAtencion > 0 ? "+" : ""}${difAtencion} min`, texto: "vs. ayer" },
    },
  ];

  const segmentos = ESTADOS.map((e) => ({ ...e, valor: est[e.clave] }));
  const totalAtendidos = data.por_sede.reduce((s, x) => s + x.atendidos, 0);
  const enConsulta = data.consultorios.filter((c) => c.en_atencion).length;

  return (
    <>
      {encabezado}
      <Mensaje>{error && `No se pudo actualizar: ${error}. Se muestran los últimos datos recibidos.`}</Mensaje>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => <Kpi key={k.titulo} {...k} />)}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* Estado de turnos */}
        <section className="tarjeta flex flex-col">
          <h2 className="mb-5 text-lg font-bold text-slate-900">Estado de turnos</h2>
          <div className="flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-start">
            <div className="relative">
              <Dona segmentos={segmentos} total={data.total} />
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-3xl font-bold text-marca-950 tabular-nums">{data.total}</p>
                  <p className="text-xs font-medium text-slate-500">turnos hoy</p>
                </div>
              </div>
            </div>
            <ul className="w-full flex-1 space-y-3.5">
              {segmentos.map((s) => (
                <li key={s.clave}>
                  <div className="mb-1.5 flex items-center gap-2 text-[15px]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="flex-1 text-slate-700">{s.texto}</span>
                    <span className="w-8 text-right font-semibold text-slate-900 tabular-nums">{s.valor}</span>
                    <span className="w-10 text-right text-slate-500 tabular-nums">{pct(s.valor, data.total)}%</span>
                  </div>
                  <Barra valor={s.valor} total={data.total} color={s.color} alto="h-1.5" />
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 border-t border-slate-100 pt-4 text-[15px] text-slate-600">
            Tiempo de espera máximo hoy: <span className="font-bold text-slate-900">{min(t.espera_maxima_min)}</span>
          </p>
        </section>

        {/* Atendidos por sede */}
        <section className="tarjeta flex flex-col">
          <h2 className="mb-5 text-lg font-bold text-slate-900">Atendidos por sede</h2>
          <ul className="flex-1 space-y-5">
            {data.por_sede.map((s, i) => (
              <li key={s.id}>
                <div className="mb-2 flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="font-semibold text-slate-800">{s.nombre}</span>
                  <span className="text-right">
                    <span className="font-semibold text-slate-900">{s.atendidos} atendidos</span>{" "}
                    <span className="text-slate-500">({pct(s.atendidos, totalAtendidos)}%)</span>
                  </span>
                </div>
                <Barra valor={s.atendidos} total={totalAtendidos} color={COLORES_SEDE[i % COLORES_SEDE.length]} />
                <p className="mt-1 text-xs text-slate-500">{s.total} turnos · {s.en_espera} en espera</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 inline-flex items-center gap-2 self-start rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600">
            <Icono nombre="reloj" className="h-4 w-4" />
            Total consolidado: <span className="font-semibold text-slate-900">{totalAtendidos} consultas efectivas</span>
          </p>
        </section>

        {/* Atención por servicio */}
        <section className="tarjeta flex flex-col lg:col-span-2 xl:col-span-1">
          <h2 className="mb-5 text-lg font-bold text-slate-900">Atención por servicio</h2>
          {data.por_servicio.length === 0 ? (
            <Vacio icono="lista" titulo="Sin turnos todavía">Cuando recepción registre pacientes, aquí verás los servicios más solicitados.</Vacio>
          ) : (
            <ul className="flex-1 space-y-4">
              {data.por_servicio.map((s) => (
                <li key={s.servicio} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-slate-800">{s.servicio}</p>
                    <p className="text-sm text-slate-500">
                      {s.atendidos} atendidos · espera promedio {min(s.espera_promedio_min)}
                    </p>
                  </div>
                  <p className="whitespace-nowrap text-[15px] font-semibold text-slate-900">
                    {s.total} {s.total === 1 ? "paciente" : "pacientes"}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-500">
            {data.por_servicio.length} servicios con turnos hoy · {enConsulta} consultorios atendiendo ahora
          </p>
        </section>
      </div>

      {/* Consultorios */}
      <section className="tarjeta mt-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Estado por consultorio</h2>
          <span className="rounded-full bg-marca-50 px-3 py-1 text-sm font-semibold text-marca-800">
            {enConsulta} en consulta · {data.consultorios.length - enConsulta} disponibles
          </span>
        </div>
        {data.consultorios.length === 0 ? (
          <Vacio icono="consultorio" titulo="Ningún consultorio ha tenido pacientes hoy">
            Los consultorios aparecerán aquí en cuanto reciban su primer turno.
          </Vacio>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.consultorios.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-500">{c.sede} · {c.piso}</p>
                    <p className="truncate text-[17px] font-bold text-slate-900">{c.nombre}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold leading-none text-marca-950 tabular-nums">{c.atendidos}</p>
                    <p className="mt-1 text-xs text-slate-500">atendidos</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                  {c.en_atencion ? (
                    <span className="flex min-w-0 items-center gap-1.5 font-medium text-accion-700">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-accion-500" />
                      <span className="truncate">En consulta · {c.en_atencion}</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="h-2 w-2 rounded-full bg-slate-300" /> Disponible
                    </span>
                  )}
                  <span className={`whitespace-nowrap ${c.en_espera ? "font-semibold text-amber-700" : "text-slate-400"}`}>
                    {c.en_espera} en espera
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
