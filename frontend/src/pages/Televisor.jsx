import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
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
  const otros = data?.en_curso.slice(1) ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-marca-950 text-white">
      <header className="flex items-center justify-between gap-4 bg-white px-8 py-4 text-marca-900">
        <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-12 w-auto" />
        <div className="text-center">
          <p className="text-2xl font-bold">{data?.sede ?? sede?.nombre ?? ""}</p>
          <p className="text-sm text-slate-500">{capitalizar(fecha.format(ahora))}</p>
        </div>
        <p className="text-4xl font-black tabular-nums">{reloj.format(ahora)}</p>
      </header>

      <main className="grid flex-1 gap-6 p-8 xl:grid-cols-[1.6fr_1fr]">
        <section
          className={`flex flex-col justify-center rounded-3xl p-10 transition-colors duration-700 ${
            principal && destacado === principal.id ? "bg-accion-600" : "bg-marca-800"
          }`}
          aria-live="assertive"
        >
          <p className="text-2xl font-semibold uppercase tracking-widest text-marca-100">Turno llamado</p>
          {principal ? (
            <>
              <p className="mt-4 text-[clamp(5rem,13vw,11rem)] font-black leading-none tracking-tight">{principal.numero}</p>
              <p className="mt-4 text-5xl font-bold">{principal.nombre}</p>
              <p className="mt-6 text-4xl text-marca-100">
                {principal.consultorio} · <span className="font-bold text-white">{principal.piso}</span>
              </p>
            </>
          ) : (
            <p className="mt-6 text-4xl text-marca-200">Espere su llamado, por favor.</p>
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <section className="rounded-3xl bg-marca-900 p-6">
            <h2 className="text-xl font-semibold uppercase tracking-wider text-marca-200">También en atención</h2>
            {otros.length === 0 ? (
              <p className="mt-4 text-lg text-marca-200">—</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {otros.map((t) => (
                  <li key={t.id} className={`flex items-center justify-between rounded-xl px-4 py-3 ${destacado === t.id ? "bg-accion-600" : "bg-marca-800"}`}>
                    <span className="text-3xl font-black">{t.numero}</span>
                    <span className="text-right text-lg leading-tight">
                      {t.consultorio}
                      <br />
                      <span className="text-marca-200">{t.piso}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex-1 rounded-3xl bg-marca-900 p-6">
            <h2 className="text-xl font-semibold uppercase tracking-wider text-marca-200">Últimos llamados</h2>
            <ul className="mt-4 space-y-2">
              {(data?.recientes ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between border-b border-marca-800 pb-2 text-xl">
                  <span className="font-bold">{t.numero}</span>
                  <span className="text-marca-200">{t.consultorio}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-center text-2xl">
            <span className="font-black">{data?.en_espera ?? 0}</span> <span className="text-marca-200">personas en espera</span>
          </p>
        </aside>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-8 pb-4 text-sm text-marca-200">
        <span>{error ? `Sin conexión: ${error}` : "Actualizado automáticamente"}</span>
        <div className="flex flex-wrap gap-2">
          <SelectorSede oscuro className="py-1.5" />
          <button type="button" onClick={alternarVoz}
            className="rounded-lg px-3 py-1.5 font-semibold ring-1 ring-marca-700 hover:bg-marca-800">
            {vozActiva ? "Desactivar voz" : "Activar voz"}
          </button>
          <button type="button" onClick={() => document.documentElement.requestFullscreen?.()}
            className="rounded-lg px-3 py-1.5 font-semibold ring-1 ring-marca-700 hover:bg-marca-800">
            Pantalla completa
          </button>
          {usuario.rol === "pantalla" ? (
            <button type="button" onClick={salir} className="rounded-lg px-3 py-1.5 font-semibold ring-1 ring-marca-700 hover:bg-marca-800">
              Salir
            </button>
          ) : (
            <Link to="/consultorio" className="rounded-lg px-3 py-1.5 font-semibold ring-1 ring-marca-700 hover:bg-marca-800">
              Volver al panel
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
