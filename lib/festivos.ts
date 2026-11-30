import Holidays from "date-holidays";

import { diasLaborablesMes } from "@/lib/fechas";

/**
 * Festivos oficiales (España, Comunitat Valenciana) según la librería date-holidays.
 * Función pura respecto a sus datos: misma entrada → misma salida. Pesa bastante, así que solo se usa
 * en el servidor (la UI recibe la lista ya calculada).
 *
 * Ojo: date-holidays no incluye todos los festivos autonómicos (p. ej. el 9 d'Octubre) ni los locales
 * de Cheste; esos se marcan a mano.
 */

export interface Festivo {
  fecha: string;
  nombre: string;
}

let instancia: Holidays | null = null;
function festivosES_VC(): Holidays {
  instancia ??= new Holidays("ES", "VC", { languages: ["es"], timezone: "Europe/Madrid" });
  return instancia;
}

const LONGITUD_MAXIMA_NOMBRE = 60; // igual que el motivo de un día sin clase

/** Festivos de tipo "public" del mes (1–12) que caen en día laborable, ordenados por fecha. */
export function festivosDelMes(año: number, mes: number): Festivo[] {
  const laborables = new Set(diasLaborablesMes(año, mes));
  const vistos = new Set<string>();
  const resultado: Festivo[] = [];
  for (const festivo of festivosES_VC().getHolidays(año)) {
    if (festivo.type !== "public") continue;
    const fecha = festivo.date.slice(0, 10); // "YYYY-MM-DD hh:mm:ss" en hora local de Madrid
    if (!laborables.has(fecha) || vistos.has(fecha)) continue;
    vistos.add(fecha);
    const nombre = festivo.name.charAt(0).toUpperCase() + festivo.name.slice(1);
    resultado.push({ fecha, nombre: nombre.slice(0, LONGITUD_MAXIMA_NOMBRE) });
  }
  return resultado.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
