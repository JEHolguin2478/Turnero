import { Link, NavLink, Outlet } from "react-router-dom";
import { ROLES, useAuth } from "../lib/auth";
import { Icono } from "./Iconos";
import { useSede } from "../lib/sede";

const ENLACES = [
  { a: "/dashboard", texto: "Dashboard", icono: "inicio", roles: ["admin"] },
  { a: "/recepcion", texto: "Recepción", icono: "recepcion", roles: ["admin", "operador"] },
  { a: "/consultorio", texto: "Consultorio", icono: "consultorio", roles: ["admin", "operador"] },
  { a: "/televisor", texto: "Televisor", icono: "televisor", roles: ["admin", "operador", "pantalla"] },
  { a: "/reportes", texto: "Reportes", icono: "reportes", roles: ["admin"] },
  { a: "/usuarios", texto: "Usuarios", icono: "usuarios", roles: ["admin"] },
  { a: "/proyecto", texto: "Proyecto", icono: "proyecto", roles: ["admin", "operador"] },
];

export default function Layout() {
  const { usuario, salir } = useAuth();
  const { sede, fija } = useSede();
  const enlaces = ENLACES.filter((e) => e.roles.includes(usuario.rol));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 lg:px-8">
          <Link to="/" className="flex items-center gap-4">
            <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-10 w-auto" />
            <p className="hidden border-l border-slate-200 pl-4 text-[15px] font-bold leading-tight text-marca-900 sm:block">
              Turnero
              <br />
              Ocupacional
            </p>
          </Link>

          <nav className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto px-1 xl:order-none xl:mx-auto xl:w-auto" aria-label="Secciones">
            {enlaces.map((e) => (
              <NavLink
                key={e.a}
                to={e.a}
                className={({ isActive }) =>
                  `flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive ? "bg-marca-800 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-marca-900"
                  }`
                }
              >
                <Icono nombre={e.icono} className="h-[18px] w-[18px]" />
                {e.texto}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3 xl:ml-0">
            <Link to="/mi-cuenta" className="flex items-center gap-3 rounded-xl px-2 py-1 hover:bg-slate-100" title="Mi cuenta">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-marca-100 text-base font-bold text-marca-800">
                {usuario.nombre.charAt(0).toUpperCase()}
              </span>
              <span className="hidden leading-tight 2xl:block">
                <span className="block text-sm font-semibold text-slate-800">{usuario.nombre}</span>
                <span className="block text-xs text-slate-500">{ROLES[usuario.rol]}{fija && sede ? ` · ${sede.nombre}` : ""}</span>
              </span>
            </Link>
            <button type="button" onClick={salir} className="btn-secundario px-3 py-2 text-sm">
              <Icono nombre="salir" className="h-4 w-4" />
              Salir
            </button>
          </div>
        </div>
      </header>

      {usuario.password_inicial && (
        <div className="border-b border-amber-200 bg-amber-50">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm text-amber-900 lg:px-8">
            <Icono nombre="llave" className="h-4 w-4 text-amber-600" />
            <p>
              Estás usando la contraseña inicial.{" "}
              <Link to="/mi-cuenta" className="font-semibold underline">Cámbiala aquí</Link> para que nadie más pueda entrar con tu usuario.
            </p>
            <Link to="/mi-cuenta" className="rounded-lg border border-amber-300 bg-amber-100/60 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100">
              Cambiar contraseña
            </Link>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-8 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
