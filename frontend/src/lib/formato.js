const hora = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit" });

/** "2026-12-18 08:23:06" (hora de Colombia) → "08:23 a. m." */
export function formatoHora(valor) {
  if (!valor) return "—";
  return hora.format(new Date(valor.replace(" ", "T")));
}

/** Minutos transcurridos desde una fecha del servidor. */
export function minutosDesde(valor, ahora = Date.now()) {
  if (!valor) return 0;
  return Math.max(0, Math.round((ahora - new Date(valor.replace(" ", "T")).getTime()) / 60000));
}

export const ESTADOS = {
  espera: { texto: "En espera", clase: "bg-amber-50 text-amber-800 ring-amber-200" },
  llamado: { texto: "En atención", clase: "bg-marca-50 text-marca-800 ring-marca-200" },
  atendido: { texto: "Atendido", clase: "bg-accion-50 text-accion-700 ring-accion-100" },
  ausente: { texto: "No se presentó", clase: "bg-slate-100 text-slate-700 ring-slate-200" },
  cancelado: { texto: "Cancelado", clase: "bg-red-50 text-red-700 ring-red-100" },
};
