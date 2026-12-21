import { createContext, useContext, useEffect, useState } from "react";
import { api, sesion } from "./api";
import { useAuth } from "./auth";

const SedeContext = createContext(null);

/**
 * Sede en la que trabaja este equipo. No depende del usuario: se elige en la barra superior
 * y se recuerda en el navegador, así el televisor de Cota siempre muestra Cota.
 */
export function SedeProvider({ children }) {
  const { usuario } = useAuth();
  const [sedes, setSedes] = useState([]);
  const [sedeId, setSedeIdState] = useState(sesion.sede);

  useEffect(() => {
    if (!usuario) return;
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
  }, [usuario]);

  const setSedeId = (id) => {
    sesion.sede = id;
    setSedeIdState(id);
  };
  const sede = sedes.find((s) => s.id === sedeId) ?? null;

  return <SedeContext.Provider value={{ sedes, sede, sedeId: sede ? sedeId : "", setSedeId }}>{children}</SedeContext.Provider>;
}

export const useSede = () => useContext(SedeContext);

export function SelectorSede({ className = "", oscuro = false }) {
  const { sedes, sedeId, setSedeId } = useSede();
  return (
    <select
      aria-label="Sede en la que trabaja este equipo"
      value={sedeId}
      onChange={(e) => setSedeId(e.target.value)}
      className={`rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-3 ${
        oscuro
          ? "border-marca-700 bg-marca-900 text-white focus:ring-marca-700"
          : "border-slate-300 bg-white text-marca-900 focus:ring-marca-100"
      } ${className}`}
    >
      {sedes.map((s) => (
        <option key={s.id} value={s.id}>{s.nombre}</option>
      ))}
    </select>
  );
}
