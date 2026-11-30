/**
 * Utilidades de fechas. Todas las fechas son cadenas "YYYY-MM-DD" que representan días del calendario
 * en Europe/Madrid. La aritmética se hace con días enteros en UTC (Date.UTC / getUTC*), así que el
 * resultado NO depende de la zona horaria del proceso (Vercel funciona en UTC).
 * La única función que mira el reloj es hoyMadrid().
 */

const REGEX_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const REGEX_MES = /^(\d{4})-(\d{2})$/;
const MS_POR_DIA = 86_400_000;

function partes(fecha: string): [number, number, number] | null {
  const m = REGEX_FECHA.exec(fecha);
  if (!m) return null;
  const a = Number(m[1]);
  const mes = Number(m[2]);
  const d = Number(m[3]);
  const f = new Date(Date.UTC(a, mes - 1, d));
  // Rechaza fechas inexistentes como 2026-02-30 (Date las "desbordaría" al mes siguiente).
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== d) return null;
  return [a, mes, d];
}

/** true si es una cadena "YYYY-MM-DD" que existe en el calendario. */
export function esFechaValida(fecha: string): boolean {
  return partes(fecha) !== null;
}

/** true si es una cadena "YYYY-MM" con mes 01–12. */
export function esMesValido(mes: string): boolean {
  const m = REGEX_MES.exec(mes);
  return !!m && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

/** Nº de días desde 1970-01-01 (entero). Lanza si la fecha no es válida. */
function aDias(fecha: string): number {
  const p = partes(fecha);
  if (!p) throw new Error(`Fecha no válida: «${fecha}» (se esperaba YYYY-MM-DD)`);
  return Date.UTC(p[0], p[1] - 1, p[2]) / MS_POR_DIA;
}

function desdeDias(dias: number): string {
  return new Date(dias * MS_POR_DIA).toISOString().slice(0, 10);
}

const dos = (n: number) => String(n).padStart(2, "0");

/** Suma (o resta) días a una fecha. */
export function sumarDias(fecha: string, dias: number): string {
  return desdeDias(aDias(fecha) + dias);
}

/** Día de la semana ISO: 1 (lunes) … 7 (domingo). */
export function diaSemana(fecha: string): number {
  // 1970-01-01 fue jueves (4).
  return ((((aDias(fecha) + 3) % 7) + 7) % 7) + 1;
}

/** Lunes a viernes. */
export function esLaborable(fecha: string): boolean {
  return diaSemana(fecha) <= 5;
}

/** Fecha del lunes de la semana (lunes a domingo) a la que pertenece `fecha`. */
export function lunesDeLaSemana(fecha: string): string {
  return sumarDias(fecha, 1 - diaSemana(fecha));
}

/**
 * Nº entero de semanas de `lunesA` a `lunesB` (negativo si B es anterior).
 * Si alguna fecha no es lunes, se usa el lunes de su semana.
 */
export function semanasEntre(lunesA: string, lunesB: string): number {
  return Math.round((aDias(lunesDeLaSemana(lunesB)) - aDias(lunesDeLaSemana(lunesA))) / 7);
}

/** Fechas laborables (lunes a viernes) del mes, en orden. `mes` va de 1 a 12. */
export function diasLaborablesMes(año: number, mes: number): string[] {
  if (!Number.isInteger(año) || !Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new Error(`Mes no válido: ${año}-${mes}`);
  }
  const primero = `${año}-${dos(mes)}-01`;
  const diasDelMes = new Date(Date.UTC(año, mes, 0)).getUTCDate();
  const resultado: string[] = [];
  for (let i = 0; i < diasDelMes; i++) {
    const fecha = sumarDias(primero, i);
    if (esLaborable(fecha)) resultado.push(fecha);
  }
  return resultado;
}

/** "YYYY-MM-DD" → "YYYY-MM". */
export function mesDeFecha(fecha: string): string {
  aDias(fecha); // valida
  return fecha.slice(0, 7);
}

/** "YYYY-MM" → { año, mes } (mes de 1 a 12). */
export function partesMes(mes: string): { año: number; mes: number } {
  if (!esMesValido(mes)) throw new Error(`Mes no válido: «${mes}» (se esperaba YYYY-MM)`);
  return { año: Number(mes.slice(0, 4)), mes: Number(mes.slice(5, 7)) };
}

/** Suma (o resta) meses a "YYYY-MM". */
export function sumarMeses(mes: string, n: number): string {
  const { año, mes: m } = partesMes(mes);
  const total = año * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${dos((total % 12) + 1)}`;
}

/** Fechas laborables entre `desde` y `hasta` (ambas incluidas), en orden. Vacío si desde > hasta. */
export function laborablesEntre(desde: string, hasta: string): string[] {
  const resultado: string[] = [];
  const fin = aDias(hasta);
  for (let d = aDias(desde); d <= fin; d++) {
    const fecha = desdeDias(d);
    if (esLaborable(fecha)) resultado.push(fecha);
  }
  return resultado;
}

const formatoMadrid = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Fecha actual en Europe/Madrid ("YYYY-MM-DD"). `ahora` solo se pasa en los tests.
 * Solo para la UI o el servidor: las funciones de cálculo reciben la fecha como parámetro.
 */
export function hoyMadrid(ahora: Date = new Date()): string {
  const p = Object.fromEntries(formatoMadrid.formatToParts(ahora).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
