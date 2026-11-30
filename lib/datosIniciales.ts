import type { Datos } from "@/lib/tipos";

/** Contenido inicial de data.json (sección 6 de CLAUDE.md). Devuelve siempre un objeto nuevo. */
export function crearDatosIniciales(): Datos {
  return {
    version: 1,
    config: {
      precioMensualPorConductor: 75,
      diasReferencia: 22,
      kmPorTrayecto: 50,
      bonoTribbuPorKm: 0.04,
      importeNoViene: 2.0,
      anclaMiercoles: { fechaLunes: "2026-11-30", conductor: "yo" },
      saldoInicialDias: { deudor: "yo", acreedor: "ethan", dias: 9 },
    },
    personas: [
      { id: "yo", nombre: "Martin", conductor: true },
      { id: "ethan", nombre: "Ethan", conductor: true },
      { id: "david", nombre: "David", conductor: false },
      { id: "nico", nombre: "Nico", conductor: false },
      { id: "carlos", nombre: "Carlos", conductor: false },
    ],
    dias: {},
    mesesCerrados: [],
    reglasVistas: { yo: false, ethan: false },
  };
}
