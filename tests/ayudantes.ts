import { conductorPrevisto } from "@/lib/calculo";
import { crearDatosIniciales } from "@/lib/datosIniciales";
import { esLaborable, sumarDias } from "@/lib/fechas";
import type { Config, Datos, EstadosTrayecto, EstadoTrayecto, IdConductor, RegistroDia, Trayectos } from "@/lib/tipos";

export const PASAJEROS = ["david", "nico", "carlos"] as const;

/** Datos iniciales con registros y cambios de config a medida. */
export function construirDatos(
  opciones: { registros?: Record<string, Partial<RegistroDia>>; config?: Partial<Config> } = {},
): Datos {
  const datos = crearDatosIniciales();
  datos.config = { ...datos.config, ...opciones.config };
  for (const [fecha, parcial] of Object.entries(opciones.registros ?? {})) {
    datos.dias[fecha] = registro(parcial);
  }
  return datos;
}

/** Registro de día con valores de relleno para los campos obligatorios. */
export function registro(parcial: Partial<RegistroDia> = {}): RegistroDia {
  return {
    tipo: "lectivo",
    registradoPor: "yo",
    actualizado: "2026-12-01T10:00:00.000Z",
    ...parcial,
  };
}

/** Todos los pasajeros con el mismo estado en ida y vuelta, con excepciones opcionales. */
export function trayectos(
  estado: EstadoTrayecto,
  excepciones: { ida?: EstadosTrayecto; vuelta?: EstadosTrayecto } = {},
): Trayectos {
  const base = Object.fromEntries(PASAJEROS.map((p) => [p, estado]));
  return { ida: { ...base, ...excepciones.ida }, vuelta: { ...base, ...excepciones.vuelta } };
}

/** Ida y vuelta con los estados por defecto de los datos iniciales: David 🚗, Nico y Carlos ✅. */
export function porDefecto(excepciones: { ida?: EstadosTrayecto; vuelta?: EstadosTrayecto } = {}): Trayectos {
  const base = { david: "sin_tribbu", nico: "tribbu", carlos: "tribbu" } as const;
  return { ida: { ...base, ...excepciones.ida }, vuelta: { ...base, ...excepciones.vuelta } };
}

/**
 * Recorre los días laborables desde `desde` y devuelve las primeras `n.yo` fechas de "yo"
 * y las primeras `n.ethan` de "ethan" (según el conductor previsto), en orden.
 */
export function fechasPorConductor(
  config: Config,
  desde: string,
  n: Record<IdConductor, number>,
): { todas: string[] } & Record<IdConductor, string[]> {
  const res: Record<IdConductor, string[]> = { yo: [], ethan: [] };
  for (let fecha = desde; res.yo.length < n.yo || res.ethan.length < n.ethan; fecha = sumarDias(fecha, 1)) {
    if (!esLaborable(fecha)) continue;
    const c = conductorPrevisto(fecha, config);
    if (res[c].length < n[c]) res[c].push(fecha);
  }
  return { ...res, todas: [...res.yo, ...res.ethan].sort() };
}

/** data.json tal como lo guardaba la versión 1 (con algo de historia: días, mes cerrado, reglas vistas). */
export function datosV1() {
  return {
    version: 1,
    config: {
      precioMensualPorConductor: 75,
      diasReferencia: 22,
      kmPorTrayecto: 50,
      bonoTribbuPorKm: 0.04,
      importeNoViene: 2,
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
    dias: {
      "2026-12-02": {
        tipo: "lectivo",
        motivo: null,
        conductorReal: "ethan",
        trayectos: { ida: { nico: "no_viene" }, vuelta: {} },
        registradoPor: "yo",
        actualizado: "2026-12-02T18:30:00.000Z",
      },
    },
    mesesCerrados: ["2026-11"],
    reglasVistas: { yo: true, ethan: false },
  };
}
