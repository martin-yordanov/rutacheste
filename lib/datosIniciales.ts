import type { Datos } from "@/lib/tipos";

/** Contenido inicial de data.json (sección 6 de CLAUDE.md). Devuelve siempre un objeto nuevo. */
export function crearDatosIniciales(): Datos {
  return {
    version: 2,
    config: {
      precioMensualPorConductor: 75,
      diasReferencia: 22,
      kmPorTrayecto: 50,
      bonoTribbuPorKm: 0.04,
      importeNoViene: 2.0,
      anclaMiercoles: { fechaLunes: "2026-11-30", conductor: "yo" },
      saldoInicialDias: { deudor: "yo", acreedor: "ethan", dias: 9 },
      fechaInicio: "2026-12-01",
    },
    personas: [
      { id: "yo", nombre: "Martin", conductor: true },
      { id: "ethan", nombre: "Ethan", conductor: true },
      { id: "david", nombre: "David", conductor: false, estadoPorDefecto: "sin_tribbu" }, // no usa Tribbu
      { id: "nico", nombre: "Nico", conductor: false, estadoPorDefecto: "tribbu" },
      { id: "carlos", nombre: "Carlos", conductor: false, estadoPorDefecto: "tribbu" },
    ],
    dias: {},
    mesesCerrados: [],
    reglasVistas: { yo: false, ethan: false },
  };
}
