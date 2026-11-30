/**
 * Migraciones de data.json entre versiones del esquema. Funciones puras: no modifican la entrada.
 * leerDatos (lib/almacen.ts) aplica migrar() en memoria antes de validar; la versión migrada se guarda
 * en el repo con la siguiente escritura normal (nunca se hace un commit solo para migrar).
 */

type Objeto = Record<string, unknown>;

const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);

/** Valores que introduce la versión 2. */
export const FECHA_INICIO_V2 = "2026-12-01";
const ESTADO_POR_DEFECTO_V2: Record<string, "tribbu" | "sin_tribbu"> = { david: "sin_tribbu" };

/** v1 → v2: añade estadoPorDefecto a los pasajeros y config.fechaInicio. No toca nada más. */
function deV1aV2(v1: Objeto): Objeto {
  const personas = Array.isArray(v1.personas)
    ? v1.personas.map((p) =>
        esObjeto(p) && p.conductor === false && p.estadoPorDefecto === undefined
          ? { ...p, estadoPorDefecto: ESTADO_POR_DEFECTO_V2[String(p.id)] ?? "tribbu" }
          : p,
      )
    : v1.personas;
  const config = esObjeto(v1.config) ? { ...v1.config, fechaInicio: v1.config.fechaInicio ?? FECHA_INICIO_V2 } : v1.config;
  return { ...v1, version: 2, config, personas };
}

const MIGRACIONES: Record<number, (datos: Objeto) => Objeto> = {
  1: deV1aV2,
};

/**
 * Lleva un data.json (ya parseado) a la versión actual aplicando las migraciones en orden.
 * Si no es un objeto o su versión no tiene migración, lo devuelve tal cual (la validación dirá qué falla).
 */
export function migrar(json: unknown): unknown {
  if (!esObjeto(json)) return json;
  let actual = json;
  while (typeof actual.version === "number" && MIGRACIONES[actual.version]) {
    actual = MIGRACIONES[actual.version](actual);
  }
  return actual;
}
