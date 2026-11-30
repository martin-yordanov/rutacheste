import { conductorPrevisto } from "@/lib/calculo";
import { crearDatosIniciales } from "@/lib/datosIniciales";
import { esLaborable, sumarDias } from "@/lib/fechas";
import type { Config, Datos, EstadosTrayecto, EstadoTrayecto, IdConductor, RegistroDia } from "@/lib/tipos";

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
): RegistroDia["trayectos"] {
  const base = Object.fromEntries(PASAJEROS.map((p) => [p, estado]));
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
