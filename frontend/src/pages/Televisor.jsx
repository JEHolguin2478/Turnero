import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { inicioPorRol, useAuth } from "../lib/auth";
import { Icono } from "../components/Iconos";
import { formatoHora } from "../lib/formato";
import { usePolling } from "../lib/usePolling";
import { SelectorSede, useSede } from "../lib/sede";

const CLAVE_VOZ = "turnero.voz";
const reloj = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit" });
const fecha = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });

const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "L-007" → "L, 7" para que la voz lo lea con claridad. */
const numeroHablado = (numero) => {
  const [prefijo, n] = numero.split("-");
  return `${prefijo}, ${Number(n)}`;
};

function anunciar(turno) {
  if (!("speechSynthesis" in window)) return;
  const texto = `Turno ${numeroHablado(turno.numero)}. ${turno.nombre}. Diríjase a ${turno.consultorio}, ${turno.piso}.`;
  const voz = new SpeechSynthesisUtterance(texto);
  voz.lang = "es-CO";
  voz.rate = 0.92;
  const espanol = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("es"));
  if (espanol) voz.voice = espanol;
  window.speechSynthesis.speak(voz);
}

export default function Televisor() {
  const { usuario, salir } = useAuth();
  const { sede, sedeId } = useSede();
  const { data, error } = usePolling(api.pantalla, 2000, sedeId, Boolean(sedeId));
  const [vozActiva, setVozActiva] = useState(() => localStorage.getItem(CLAVE_VOZ) === "si");
  const [ahora, setAhora] = useState(() => new Date());
  const [destacado, setDestacado] = useState(null);
  const vistos = useRef(null);

  // Al cambiar de sede, lo que ya está en pantalla no se vuelve a anunciar.
  useEffect(() => {
    vistos.current = null;
  }, [sedeId]);

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Detecta llamados nuevos o repetidos comparando (id, cantidad de llamadas).
  useEffect(() => {
    if (!data) return;
    const actuales = new Map(data.en_curso.map((t) => [t.id, t.llamadas]));
    if (vistos.current === null) {
      vistos.current = actuales; // primera carga: no anunciar lo que ya estaba en pantalla
      return;
    }
    const nuevos = data.en_curso
      .filter((t) => vistos.current.get(t.id) !== t.llamadas)
      .sort((a, b) => a.ultimo_llamado_en.localeCompare(b.ultimo_llamado_en));
    vistos.current = actuales;
    if (!nuevos.length) return;
    setDestacado(nuevos[nuevos.length - 1].id);
    if (vozActiva) nuevos.forEach(anunciar);
  }, [data, vozActiva]);

  useEffect(() => {
    if (destacado === null) return;
    const id = window.setTimeout(() => setDestacado(null), 8000);
    return () => window.clearTimeout(id);
  }, [destacado]);

  function alternarVoz() {
    const nueva = !vozActiva;
    setVozActiva(nueva);
    localStorage.setItem(CLAVE_VOZ, nueva ? "si" : "no");
    if (nueva) {
      // El navegador exige un clic antes de permitir audio; esta frase lo habilita.
      const prueba = new SpeechSynthesisUtterance("Voz activada");
      prueba.lang = "es-CO";
      window.speechSynthesis?.speak(prueba);
    } else {
      window.speechSynthesis?.cancel();
    }
  }

  const principal = data?.en_curso[0];
  const enAtencion = data?.en_curso ?? [];
  const recientes = data?.recientes ?? [];
  const resaltado = principal && destacado === principal.id;
  const nombreSede = data?.sede ?? sede?.nombre ?? "";
  const CONTROL = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800";

  return (
    <div className="flex h-screen min-h-[640px] flex-col overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200/70 text-slate-900">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-6 border-b border-slate-200 bg-white px-8 py-4">
        <div className="flex items-center gap-4">
          <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-11 w-auto" />
          <span className="text-slate-300">•</span>
          <p className="whitespace-nowrap text-xl font-semibold text-slate-900">Turnero Ocupacional</p>
        </div>
        <p className="whitespace-nowrap text-xl text-slate-600">
          {nombreSede} <span className="px-1.5 text-slate-300">•</span> Pantalla de Turnos
        </p>
        <p className="flex items-center justify-end gap-2.5 whitespace-nowrap text-xl text-slate-600">
          <Icono nombre="reloj" className="h-6 w-6 text-slate-500" />
          {capitalizar(fecha.format(ahora))}
          <span className="text-slate-300">•</span>
          <span className="font-semibold tabular-nums text-slate-900">{reloj.format(ahora)}</span>
        </p>
      </header>

      <main className="grid min-h-0 flex-1 gap-8 px-8 py-8 xl:grid-cols-[1fr_1.05fr]">
        {/* Llamado actual */}
        <section
          aria-live="assertive"
          className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_2px_4px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.08)] transition-all duration-700 ${
            resaltado ? "border-accion-500 ring-4 ring-accion-500/30" : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-7 py-5">
            <h2 className="text-[28px] font-semibold text-slate-900">Llamado actual</h2>
            <span className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-lg font-medium transition-colors ${
              resaltado ? "border-accion-500 bg-accion-50 text-accion-700" : "border-slate-300 bg-slate-50 text-slate-700"}`}>
              <Icono nombre="campana" className={`h-5 w-5 ${resaltado ? "animate-bounce" : ""}`} />
              Turno llamado actual
            </span>
          </div>

          {principal ? (
            <div className="flex min-h-0 flex-1 flex-col px-7 py-6">
              <div className="flex-1 space-y-5">
                <Dato etiqueta="Código de turno">
                  <span className="text-[clamp(3rem,5.5vw,4.5rem)] font-bold leading-none tracking-tight text-slate-900">
                    Turno {principal.numero}
                  </span>
                </Dato>
                <Dato etiqueta="Consultorio / destino">{principal.consultorio} <span className="text-slate-400">•</span> {principal.piso}</Dato>
                <Dato etiqueta="Paciente">{principal.nombre}</Dato>
                <Dato etiqueta="Servicio">{principal.servicio}</Dato>
              </div>
              <p className={`mt-6 flex items-center gap-3 rounded-xl px-6 py-4 text-2xl font-medium text-white transition-colors ${
                resaltado ? "bg-accion-500" : "bg-accion-600"}`}>
                <Icono nombre="volver" className="h-7 w-7 rotate-180" />
                Por favor, diríjase a {principal.consultorio}
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-7 py-10 text-center">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-slate-100 text-slate-400">
                <Icono nombre="campana" className="h-10 w-10" grosor={1.4} />
              </span>
              <p className="mt-6 text-[clamp(2.25rem,4vw,3.25rem)] font-bold leading-tight text-slate-900">Espere su llamado, por favor.</p>
              <p className="mt-2 text-xl text-slate-500">El próximo turno aparecerá aquí en unos momentos.</p>
            </div>
          )}
        </section>

        <aside className="flex min-h-0 flex-col gap-8">
          <Tabla titulo="Turnos en atención" columnas={["Turno", "Consultorio", "Servicio"]}
            vacio="No hay pacientes en atención en este momento."
            filas={enAtencion.slice(0, 5).map((t) => ({ id: t.id, resaltar: destacado === t.id, celdas: [t.numero, t.consultorio, t.servicio] }))} />
          <Tabla titulo="Últimos turnos llamados" columnas={["Turno", "Consultorio", "Hora"]}
            vacio="Todavía no se han llamado turnos hoy."
            filas={recientes.slice(0, 4).map((t) => ({ id: t.id, celdas: [t.numero, t.consultorio, formatoHora(t.llamado_en)] }))} />
        </aside>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-slate-200 bg-white/70 px-8 py-3 text-[15px] text-slate-600">
        <p className="flex flex-wrap items-center gap-x-2.5">
          <span>{nombreSede}</span>
          <span className="text-slate-300">•</span>
          <span className={`flex items-center gap-1.5 ${error ? "font-semibold text-red-600" : ""}`}>
            <span className={`h-2 w-2 rounded-full ${error ? "bg-red-500" : "animate-pulse bg-accion-500"}`} />
            {error ? `Sin conexión: ${error}` : "Actualización automática en tiempo real"}
          </span>
          <span className="text-slate-300">•</span>
          <span><span className="font-semibold text-slate-900">{data?.en_espera ?? 0}</span> {data?.en_espera === 1 ? "paciente" : "pacientes"} en espera</span>
          <span className="text-slate-300">•</span>
          <button type="button" onClick={alternarVoz} className="inline-flex items-center gap-1.5 hover:text-slate-900"
            title={vozActiva ? "Clic para desactivar la voz" : "Clic para activar la voz"}>
            {vozActiva ? "Audio activo" : "Audio desactivado"}
            <Icono nombre={vozActiva ? "volumen" : "silencio"} className="h-4 w-4" />
          </button>
        </p>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <SelectorSede className="scale-90" />
          <button type="button" onClick={() => document.documentElement.requestFullscreen?.()} className={CONTROL}>
            <Icono nombre="expandir" className="h-4 w-4" /> Pantalla completa
          </button>
          {usuario.rol === "pantalla" ? (
            <button type="button" onClick={salir} className={CONTROL}>
              <Icono nombre="salir" className="h-4 w-4" /> Salir
            </button>
          ) : (
            <Link to={inicioPorRol(usuario.rol)} className={CONTROL}>
              <Icono nombre="volver" className="h-4 w-4" /> Volver al panel
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}

function Dato({ etiqueta, children }) {
  return (
    <div>
      <p className="text-base font-medium uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className="mt-1 text-[clamp(1.75rem,2.6vw,2.25rem)] font-semibold leading-tight text-slate-900">{children}</p>
    </div>
  );
}

function Tabla({ titulo, columnas, filas, vacio }) {
  return (
    <section className="min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_4px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.08)]">
      <h2 className="border-b border-slate-200 px-6 py-4 text-xl font-semibold uppercase tracking-wide text-slate-900">{titulo}</h2>
      <div className="px-5 pb-2 pt-3">
        <div className="grid grid-cols-[0.8fr_1.4fr_1.8fr] gap-4 border-b border-slate-200 px-2 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          {columnas.map((c) => <span key={c}>{c}</span>)}
        </div>
        {filas.length === 0 ? (
          <p className="px-2 py-6 text-center text-lg text-slate-500">{vacio}</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {filas.map((f) => (
              <li key={f.id} className={`grid grid-cols-[0.8fr_1.4fr_1.8fr] items-center gap-4 rounded-lg px-2 py-2.5 text-xl transition-colors ${
                f.resaltar ? "bg-accion-50" : ""}`}>
                {f.celdas.map((c, i) => (
                  <span key={i} className={`truncate ${i === 0 ? "flex items-center gap-2.5 font-medium" : "text-slate-700"}`}>
                    {i === 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-marca-500" />}
                    {c}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
