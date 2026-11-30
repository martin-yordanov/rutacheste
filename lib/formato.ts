import { partesMes } from "@/lib/fechas";

/**
 * Formato de fechas en es-ES. Las fechas "YYYY-MM-DD" son días de calendario: se anclan a mediodía UTC
 * y se formatean en UTC, así el día nunca se desplaza. Las marcas de tiempo ISO se muestran en Europe/Madrid.
 */

const aFechaUTC = (fecha: string) => new Date(`${fecha}T12:00:00Z`);

const formatoLargo = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const formatoCorto = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const formatoMarca = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

const sinPunto = (s: string) => s.replace(/\./g, "");

/** "miércoles, 2 de diciembre de 2026" */
export function fechaLarga(fecha: string): string {
  return formatoLargo.format(aFechaUTC(fecha));
}

/** "2 dic" */
export function fechaCorta(fecha: string): string {
  return sinPunto(formatoCorto.format(aFechaUTC(fecha)));
}

/** "Diciembre 2026" */
export function nombreMes(mes: string): string {
  const { año, mes: m } = partesMes(mes);
  const texto = formatoMes.format(new Date(Date.UTC(año, m - 1, 15, 12))).replace(" de ", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** ISO → "2 dic, 18:30" en hora de Madrid. */
export function marcaTiempo(iso: string): string {
  return sinPunto(formatoMarca.format(new Date(iso)));
}
