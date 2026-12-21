import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, inicioPorRol, useAuth } from "./lib/auth";
import { SedeProvider } from "./lib/sede";
import Layout from "./components/Layout";
import { Cargando } from "./components/ui";
import Login from "./pages/Login";
import Recepcion from "./pages/Recepcion";
import Consultorio from "./pages/Consultorio";
import Televisor from "./pages/Televisor";
import Reportes from "./pages/Reportes";
import Usuarios from "./pages/Usuarios";
import MiCuenta from "./pages/MiCuenta";
import Proyecto from "./pages/Proyecto";
import Dashboard from "./pages/Dashboard";

/** Muestra la página solo si hay sesión y el rol está permitido. */
function Protegida({ roles, children }) {
  const { usuario, verificando } = useAuth();
  if (verificando) return <Cargando texto="Verificando sesión…" />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={inicioPorRol(usuario.rol)} replace />;
  return children;
}

const PERSONAL = ["admin", "operador"];
const ADMIN = ["admin"];

function Rutas() {
  const { usuario } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={usuario ? <Navigate to={inicioPorRol(usuario.rol)} replace /> : <Login />} />
      <Route path="/proyecto-publico" element={<Proyecto publico />} />
      <Route path="/televisor" element={<Protegida><Televisor /></Protegida>} />
      <Route element={<Protegida roles={PERSONAL}><Layout /></Protegida>}>
        <Route path="/dashboard" element={<Protegida roles={ADMIN}><Dashboard /></Protegida>} />
        <Route path="/recepcion" element={<Recepcion />} />
        <Route path="/consultorio" element={<Consultorio />} />
        <Route path="/mi-cuenta" element={<MiCuenta />} />
        <Route path="/proyecto" element={<Proyecto />} />
        <Route path="/reportes" element={<Protegida roles={ADMIN}><Reportes /></Protegida>} />
        <Route path="/usuarios" element={<Protegida roles={ADMIN}><Usuarios /></Protegida>} />
      </Route>
      <Route path="*" element={<Navigate to={usuario ? inicioPorRol(usuario.rol) : "/login"} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SedeProvider>
        <HashRouter>
          <Rutas />
        </HashRouter>
      </SedeProvider>
    </AuthProvider>
  );
}
