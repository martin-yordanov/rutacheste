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
}

function nombre(personas: Persona[], id: IdConductor): string {
  return personas.find((p) => p.id === id)?.nombre ?? id;
}

export function prepararTextosReglas(config: Config, personas: Persona[]): TextosReglas {
  const precios = preciosDesdeConfig(config);
  return {
    nombreYo: nombre(personas, "yo"),
    nombreEthan: nombre(personas, "ethan"),
    precioMensual: formatearEuros(config.precioMensualPorConductor, { sinDecimalesSiEntero: true }),
    diasReferencia: new Intl.NumberFormat("es-ES").format(config.diasReferencia),
    precioTrayecto: formatearEuros(precios.precioTrayecto),
    descuentoTribbu: formatearEuros(precios.descuentoTribbu),
    importeTribbu: formatearEuros(precios.importeTribbu),
    importeNoViene: formatearEuros(precios.importeNoViene),
  };
}
