import { ESTADOS } from "../lib/formato";
import { Icono } from "./Iconos";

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

/** Estado vacío con ícono, título y explicación, en un recuadro punteado. */
export function Vacio({ icono, titulo, children, oscuro = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center ${
        oscuro ? "border-white/20 text-marca-100" : "border-slate-300 bg-slate-50/60 text-slate-500"
      }`}
    >
      {icono && (
        <span className={`mb-3 grid h-14 w-14 place-items-center rounded-full ${oscuro ? "bg-white/10" : "bg-marca-50 text-marca-500"}`}>
          <Icono nombre={icono} className="h-7 w-7" grosor={1.5} />
        </span>
      )}
      {titulo && <p className={`font-semibold ${oscuro ? "text-white" : "text-slate-800"}`}>{titulo}</p>}
      {children && <p className="mt-1 max-w-sm text-sm">{children}</p>}
    </div>
  );
}

export function Titulo({ titulo, descripcion, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-marca-950">{titulo}</h1>
        {descripcion && <p className="mt-1.5 text-[15px] text-slate-500">{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}

/** Encabezado de una tarjeta: ícono + título y, a la derecha, un dato opcional. */
export function EncabezadoTarjeta({ icono, titulo, detalle, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icono && <Icono nombre={icono} className="h-5 w-5 text-marca-500" />}
        <div>
          <h2 className="text-lg font-bold text-slate-900">{titulo}</h2>
          {detalle && <p className="text-sm text-slate-500">{detalle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}
