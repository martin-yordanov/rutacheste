import { conductorPrevisto, esAnteriorAlInicio } from "@/lib/calculo";
import { diasLaborablesMes, esLaborable, lunesDeLaSemana, sumarDias } from "@/lib/fechas";
import type { Datos, RegistroDia } from "@/lib/tipos";

/**
 * Datos que se envían al cliente para un mes: los registros de ese mes y, de otros meses, solo los días
 * que afectan al saldo de días debidos (lectivos con conductorReal ≠ previsto). Así el cliente puede
 * recalcular resumen y saldo con lib/calculo.ts sin recibir todo data.json.
 */
export function datosParaCliente(datos: Datos, mes: string): Datos {
  const dias = Object.fromEntries(
    Object.entries(datos.dias).filter(
      ([fecha, r]) =>
        fecha.startsWith(`${mes}-`) ||
        (!esAnteriorAlInicio(fecha, datos.config) &&
          r.tipo === "lectivo" &&
          r.conductorReal !== undefined &&
          r.conductorReal !== conductorPrevisto(fecha, datos.config)),
    ),
  );
  return { ...datos, dias };
}

/** Cambio local (optimista) sobre los registros, mientras la Server Action guarda en GitHub. */
export type CambioLocal =
  | { tipo: "guardar"; fecha: string; registro: RegistroDia }
  | { tipo: "borrar"; fecha: string }
  | {
      tipo: "sinClase";
      dias: { fecha: string; motivo: string }[];
      /** true: solo días sin registro (festivos). false: sobrescribe tipo y motivo y conserva el resto. */
      soloSinRegistro: boolean;
      registradoPor: RegistroDia["registradoPor"];
      actualizado: string;
    };

/** Aplica un cambio local sin modificar el objeto recibido (reductor de useOptimistic). */
export function aplicarCambioLocal(dias: Datos["dias"], cambio: CambioLocal): Datos["dias"] {
  const copia = { ...dias };
  switch (cambio.tipo) {
    case "guardar":
      copia[cambio.fecha] = cambio.registro;
      break;
    case "borrar":
      delete copia[cambio.fecha];
      break;
    case "sinClase":
      for (const { fecha, motivo } of cambio.dias) {
        if (cambio.soloSinRegistro && copia[fecha]) continue;
        copia[fecha] = {
          ...copia[fecha],
          tipo: "sin_clase",
          motivo,
          registradoPor: cambio.registradoPor,
          actualizado: cambio.actualizado,
        };
      }
      break;
  }
  return copia;
}

/** Funciones puras para pintar el calendario (sin importes: eso es cosa de lib/calculo.ts). */

export interface CeldaCalendario {
  fecha: string;
  /** false para los días de otros meses que completan la primera y la última semana. */
  delMes: boolean;
}

/**
 * Cuadrícula del mes en semanas de 5 columnas (lunes a viernes). Empieza en el lunes de la semana del
 * primer día laborable y termina en el viernes de la semana del último, así nunca hay filas vacías.
 */
export function construirCuadricula(año: number, mes: number): CeldaCalendario[][] {
  const laborables = diasLaborablesMes(año, mes);
  const delMes = new Set(laborables);
  const ultimoLunes = lunesDeLaSemana(laborables[laborables.length - 1]);
  const semanas: CeldaCalendario[][] = [];
  for (let lunes = lunesDeLaSemana(laborables[0]); lunes <= ultimoLunes; lunes = sumarDias(lunes, 7)) {
    semanas.push(
      [0, 1, 2, 3, 4].map((i) => {
        const fecha = sumarDias(lunes, i);
        return { fecha, delMes: delMes.has(fecha) };
      }),
    );
  }
  return semanas;
}

/**
 * Día "sin revisar": laborable, desde fechaInicio, ya pasado (anterior a `hoy`) y sin registro en data.json.
 * Un día sin registro es lectivo por defecto, así que solo puede tratarse de un día lectivo.
 */
export function esSinRevisar(datos: Pick<Datos, "dias" | "config">, fecha: string, hoy: string): boolean {
  return (
    fecha < hoy && !esAnteriorAlInicio(fecha, datos.config) && esLaborable(fecha) && datos.dias[fecha] === undefined
  );
}

/** Fechas sin revisar de una lista (p. ej. los laborables de un mes). */
export function diasSinRevisar(datos: Pick<Datos, "dias" | "config">, fechas: readonly string[], hoy: string): string[] {
  return fechas.filter((f) => esSinRevisar(datos, f, hoy));
}
