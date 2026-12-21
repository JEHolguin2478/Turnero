import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, sesion, SESION_VENCIDA } from "./api";

const AuthContext = createContext(null);

export const ROLES = {
  admin: "Administrador",
  operador: "Operador",
  pantalla: "Pantalla (solo lectura)",
};

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [verificando, setVerificando] = useState(Boolean(sesion.token));
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (!sesion.token) return;
    api
      .yo()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setVerificando(false));
  }, []);

  useEffect(() => {
    const alVencer = () => {
      setUsuario(null);
      setAviso("Tu sesión venció. Inicia sesión nuevamente.");
    };
    window.addEventListener(SESION_VENCIDA, alVencer);
    return () => window.removeEventListener(SESION_VENCIDA, alVencer);
  }, []);

  const entrar = useCallback(async (datos) => {
    const resultado = await api.login(datos);
    sesion.token = resultado.token;
    setAviso("");
    setUsuario(resultado.usuario);
    return resultado.usuario;
  }, []);

  const salir = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Aunque falle la red, la sesión local se cierra.
    }
    sesion.token = null;
    setUsuario(null);
  }, []);

  return (
    <AuthContext.Provider value={{ usuario, setUsuario, verificando, aviso, entrar, salir }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

/** Ruta inicial según el rol del usuario. */
export const inicioPorRol = (rol) => (rol === "pantalla" ? "/televisor" : rol === "admin" ? "/dashboard" : "/recepcion");
