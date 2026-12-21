import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Consulta el API al montar y luego cada `intervalo` ms, sin solapar peticiones.
 * Si `clave` cambia (por ejemplo, la sede), descarta los datos y vuelve a consultar.
 * Mientras `activo` sea falso (por ejemplo, sin sede elegida) no consulta nada.
 * Devuelve { data, error, cargando, recargar }.
 */
export function usePolling(consulta, intervalo = 3000, clave = "", activo = true) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const enCurso = useRef(false);
  const consultaRef = useRef(consulta);
  const claveRef = useRef(clave);
  consultaRef.current = consulta;
  claveRef.current = clave;

  const recargar = useCallback(async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    const claveDeEstaConsulta = claveRef.current;
    try {
      const resultado = await consultaRef.current();
      if (claveDeEstaConsulta === claveRef.current) {
        setData(resultado);
        setError("");
      }
    } catch (e) {
      if (claveDeEstaConsulta === claveRef.current) setError(e.message);
    } finally {
      enCurso.current = false;
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError("");
    setCargando(activo);
    if (!activo) return;
    enCurso.current = false;
    recargar();
    const id = window.setInterval(recargar, intervalo);
    return () => window.clearInterval(id);
  }, [recargar, intervalo, clave, activo]);

  return { data, error, cargando, recargar };
}
