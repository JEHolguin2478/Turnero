import { ESTADOS } from "../lib/formato";

export function EstadoBadge({ estado }) {
  const info = ESTADOS[estado] ?? { texto: estado, clase: "bg-slate-100 text-slate-700 ring-slate-200" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${info.clase}`}>
      {info.texto}
    </span>
  );
}

export function Mensaje({ tipo = "error", children }) {
  if (!children) return null;
  const estilos = {
    error: "border-red-200 bg-red-50 text-red-800",
    exito: "border-accion-100 bg-accion-50 text-accion-700",
    info: "border-marca-100 bg-marca-50 text-marca-800",
  };
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${estilos[tipo]}`}>
      {children}
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }) {
  return <p className="py-6 text-center text-sm text-slate-500">{texto}</p>;
}

export function Vacio({ children }) {
  return <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Titulo({ titulo, descripcion, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-marca-900">{titulo}</h1>
        {descripcion && <p className="mt-1 text-slate-600">{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}
