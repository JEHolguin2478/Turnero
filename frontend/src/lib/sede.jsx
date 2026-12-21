import { createContext, useContext, useEffect, useState } from "react";
import { api, sesion } from "./api";
import { useAuth } from "./auth";
import { Icono } from "../components/Iconos";

const SedeContext = createContext(null);

/**
 * Sede con la que se trabaja.
 * - Usuario con sede fija (por ejemplo recepcion.cota): siempre la suya; no puede cambiarla.
 * - Usuario sin sede (administrador): la elige en cada pantalla y se recuerda en el navegador.
 */
export function SedeProvider({ children }) {
  const { usuario } = useAuth();
  const [sedes, setSedes] = useState([]);
  const [sedeId, setSedeIdState] = useState(sesion.sede);

  const fija = usuario?.sede_id ?? null;

  useEffect(() => {
    if (!usuario) return;
    if (fija) {
      sesion.sede = fija;
      setSedeIdState(fija);
    }
    api
      .sedes()
      .then((lista) => {
        setSedes(lista);
        if (!lista.some((s) => s.id === sesion.sede) && lista[0]) {
          sesion.sede = lista[0].id;
          setSedeIdState(lista[0].id);
        }
      })
      .catch(() => setSedes([]));
  }, [usuario, fija]);

  const setSedeId = (id) => {
    if (fija) return;
    sesion.sede = id;
    setSedeIdState(id);
  };
  const sede = sedes.find((s) => s.id === sedeId) ?? null;

  return <SedeContext.Provider value={{ sedes, sede, sedeId: sede ? sedeId : "", setSedeId, fija: Boolean(fija) }}>{children}</SedeContext.Provider>;
}

export const useSede = () => useContext(SedeContext);

/**
 * Sede de este equipo. Ya no está en la barra superior: solo aparece en las pantallas que
 * trabajan con una sede (recepción, consultorio y televisor).
 */
export function SelectorSede({ className = "", oscuro = false }) {
  const { sedes, sede, sedeId, setSedeId, fija } = useSede();
  if (fija) {
    // Sede asignada al usuario: se muestra, pero no se puede cambiar.
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
          oscuro ? "border-white/20 bg-white/5 text-white" : "border-slate-200 bg-slate-50 text-marca-900"
        } ${className}`}
        title="Sede asignada a tu usuario"
      >
        <Icono nombre="ubicacion" className={`h-4 w-4 ${oscuro ? "text-marca-200" : "text-marca-500"}`} />
        {sede?.nombre ?? ""}
      </span>
    );
  }
  return (
    <label
      className={`relative inline-flex items-center rounded-xl border text-sm font-semibold focus-within:ring-3 ${
        oscuro
          ? "border-white/20 bg-white/5 text-white focus-within:ring-white/20"
          : "border-slate-300 bg-white text-marca-900 shadow-xs focus-within:ring-marca-100"
      } ${className}`}
      title="Sede en la que trabaja este equipo"
    >
      <Icono nombre="ubicacion" className={`pointer-events-none absolute left-3 h-4 w-4 ${oscuro ? "text-marca-200" : "text-marca-500"}`} />
      <select
        aria-label="Sede en la que trabaja este equipo"
        value={sedeId}
        onChange={(e) => setSedeId(e.target.value)}
        className={`cursor-pointer appearance-none rounded-xl bg-transparent py-2.5 pl-9 pr-9 outline-none ${oscuro ? "[&>option]:text-slate-900" : ""}`}
      >
        {sedes.map((s) => (
          <option key={s.id} value={s.id}>{s.nombre}</option>
        ))}
      </select>
      <Icono nombre="flecha" className="pointer-events-none absolute right-3 h-4 w-4 opacity-60" />
    </label>
  );
}
