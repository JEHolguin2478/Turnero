import { Link, NavLink, Outlet } from "react-router-dom";
import { ROLES, useAuth } from "../lib/auth";
import { SelectorSede } from "../lib/sede";

const ENLACES = [
  { a: "/recepcion", texto: "Recepción", roles: ["admin", "operador"] },
  { a: "/consultorio", texto: "Consultorio", roles: ["admin", "operador"] },
  { a: "/televisor", texto: "Televisor", roles: ["admin", "operador", "pantalla"] },
  { a: "/reportes", texto: "Reportes", roles: ["admin"] },
  { a: "/usuarios", texto: "Usuarios", roles: ["admin"] },
  { a: "/proyecto", texto: "Proyecto", roles: ["admin", "operador"] },
];

export default function Layout() {
  const { usuario, salir } = useAuth();
  const enlaces = ENLACES.filter((e) => e.roles.includes(usuario.rol));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-9 w-auto" />
            <p className="hidden border-l border-slate-200 pl-3 text-sm font-bold leading-tight text-marca-900 xl:block">
              Turnero
              <br />
              Ocupacional
            </p>
          </div>
          <SelectorSede />
          <nav className="order-3 flex w-full gap-1 overflow-x-auto lg:order-none lg:w-auto" aria-label="Secciones">
            {enlaces.map((e) => (
              <NavLink
                key={e.a}
                to={e.a}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive ? "bg-marca-50 text-marca-800" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                {e.texto}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/mi-cuenta" className="rounded-lg px-2 py-1 text-right hover:bg-slate-100" title="Mi cuenta">
              <p className="text-sm font-semibold text-slate-800">{usuario.nombre}</p>
              <p className="text-xs text-slate-500">{ROLES[usuario.rol]}</p>
            </Link>
            <button type="button" onClick={salir} className="btn-secundario px-3 py-2 text-sm">
              Salir
            </button>
          </div>
        </div>
      </header>
      {usuario.password_inicial && (
        <div className="border-b border-amber-200 bg-amber-50">
          <p className="mx-auto max-w-7xl px-4 py-2 text-sm text-amber-900">
            Estás usando la contraseña inicial.{" "}
            <Link to="/mi-cuenta" className="font-semibold underline">
              Cámbiala aquí
            </Link>{" "}
            para que nadie más pueda entrar con tu usuario.
          </p>
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
