import type { EstadoTrayecto, IdConductor } from "@/lib/tipos";

/**
 * Colores fijos de cada conductor (contraste AA del texto sobre el fondo). El color nunca es la única
 * pista: siempre va acompañado de la inicial o del nombre.
 */
export const COLOR_CONDUCTOR: Record<IdConductor, string> = {
  yo: "bg-indigo-700 text-white", // ≈ 8,6:1
  ethan: "bg-amber-400 text-amber-950", // ≈ 10:1
};

export const ESTADOS: Record<EstadoTrayecto, { icono: string; corto: string; largo: string }> = {
  tribbu: { icono: "✅", corto: "Tribbu", largo: "viene e inicia Tribbu" },
  sin_tribbu: { icono: "🚗", corto: "Sin Tribbu", largo: "viene sin iniciar Tribbu" },
  no_viene: { icono: "❌", corto: "No viene", largo: "no viene" },
};

/** Ciclo de estados al pulsar un trayecto: ✅ → 🚗 → ❌ → ✅. */
export const SIGUIENTE_ESTADO: Record<EstadoTrayecto, EstadoTrayecto> = {
  tribbu: "sin_tribbu",
  sin_tribbu: "no_viene",
  no_viene: "tribbu",
};

export const claseBotonSecundario =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";

export const claseBotonPrimario =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-60";

export const claseBotonPeligro =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950";

/** Botón conmutable (aria-pressed): resaltado cuando está activo. */
export function claseConmutador(activo: boolean): string {
  return `inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-60 ${
    activo
      ? "border-teal-700 bg-teal-700 text-white"
      : "border-zinc-300 hover:border-teal-500 dark:border-zinc-700"
  }`;
}
