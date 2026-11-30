import { formatearEuros, preciosDesdeConfig } from "@/lib/calculo";
import type { Config, IdConductor, Persona } from "@/lib/tipos";

/**
 * Textos ya calculados y formateados para la ventana de reglas.
 * Se generan en el servidor a partir de config: la UI solo los muestra, nunca calcula importes.
 */
export interface TextosReglas {
  nombreYo: string;
  nombreEthan: string;
  precioMensual: string;
  diasReferencia: string;
  precioTrayecto: string;
  descuentoTribbu: string;
  importeTribbu: string;
  importeNoViene: string;
  /** Pasajeros cuyo estado por defecto es "sin_tribbu" ("David"), o null si no hay ninguno. */
  sinTribbuPorDefecto: string | null;
  /** true si hay más de uno (para concordar «no usa» / «no usan»). */
  sinTribbuPorDefectoVarios: boolean;
}

function nombre(personas: Persona[], id: IdConductor): string {
  return personas.find((p) => p.id === id)?.nombre ?? id;
}

export function prepararTextosReglas(config: Config, personas: Persona[]): TextosReglas {
  const precios = preciosDesdeConfig(config);
  const sinTribbu = personas.filter((p) => !p.conductor && p.estadoPorDefecto === "sin_tribbu").map((p) => p.nombre);
  return {
    nombreYo: nombre(personas, "yo"),
    nombreEthan: nombre(personas, "ethan"),
    precioMensual: formatearEuros(config.precioMensualPorConductor, { sinDecimalesSiEntero: true }),
    diasReferencia: new Intl.NumberFormat("es-ES").format(config.diasReferencia),
    precioTrayecto: formatearEuros(precios.precioTrayecto),
    descuentoTribbu: formatearEuros(precios.descuentoTribbu),
    importeTribbu: formatearEuros(precios.importeTribbu),
    importeNoViene: formatearEuros(precios.importeNoViene),
    sinTribbuPorDefecto: sinTribbu.length ? new Intl.ListFormat("es", { type: "conjunction" }).format(sinTribbu) : null,
    sinTribbuPorDefectoVarios: sinTribbu.length > 1,
  };
}
