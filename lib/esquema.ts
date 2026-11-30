import { z } from "zod";

/**
 * Esquemas zod de data.json (sección 6 de CLAUDE.md).
 * Los tipos del dominio se derivan de aquí (ver /lib/tipos.ts).
 */

// ── Utilidades de formato ────────────────────────────────────────────────────

const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_MES = /^\d{4}-\d{2}$/;

/** Comprueba que "YYYY-MM-DD" es una fecha real del calendario (sin depender de la zona horaria). */
function esFechaReal(texto: string): boolean {
  if (!REGEX_FECHA.test(texto)) return false;
  const [a, m, d] = texto.split("-").map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return (
    fecha.getUTCFullYear() === a &&
    fecha.getUTCMonth() === m - 1 &&
    fecha.getUTCDate() === d
  );
}

/** Día de la semana de una fecha "YYYY-MM-DD" (0 = domingo … 6 = sábado). */
function diaSemana(texto: string): number {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

export const esquemaFecha = z
  .string()
  .refine(esFechaReal, { message: "La fecha debe tener el formato YYYY-MM-DD y existir en el calendario" });

export const esquemaMes = z.string().refine(
  (t) => REGEX_MES.test(t) && Number(t.slice(5, 7)) >= 1 && Number(t.slice(5, 7)) <= 12,
  { message: "El mes debe tener el formato YYYY-MM" },
);

const numeroPositivo = (campo: string) =>
  z.number({ message: `${campo} debe ser un número` }).positive({ message: `${campo} debe ser mayor que 0` });

// ── Enumeraciones del dominio ────────────────────────────────────────────────

export const esquemaIdConductor = z.enum(["yo", "ethan"], {
  message: 'El conductor debe ser "yo" o "ethan"',
});

/** Los pasajeros se definen en `personas`; su id es cualquier texto no vacío. */
export const esquemaIdPasajero = z.string().min(1, { message: "El id del pasajero no puede estar vacío" });

export const esquemaEstadoTrayecto = z.enum(["tribbu", "sin_tribbu", "no_viene"], {
  message: 'El estado del trayecto debe ser "tribbu", "sin_tribbu" o "no_viene"',
});

export const esquemaTipoDia = z.enum(["lectivo", "sin_clase"], {
  message: 'El tipo de día debe ser "lectivo" o "sin_clase"',
});

export const esquemaNombreTrayecto = z.enum(["ida", "vuelta"]);

// ── Estructuras ──────────────────────────────────────────────────────────────

export const esquemaPersona = z.object({
  id: z.string().min(1, { message: "El id de la persona no puede estar vacío" }),
  nombre: z.string().min(1, { message: "El nombre de la persona no puede estar vacío" }),
  conductor: z.boolean(),
});

/** Estado de cada pasajero en un trayecto. Un pasajero que no aparece se considera "tribbu". */
export const esquemaEstadosTrayecto = z.record(esquemaIdPasajero, esquemaEstadoTrayecto);

export const esquemaTrayectos = z.object({
  ida: esquemaEstadosTrayecto,
  vuelta: esquemaEstadosTrayecto,
});

export const esquemaRegistroDia = z.object({
  tipo: esquemaTipoDia,
  motivo: z.string().nullable().optional(),
  conductorReal: esquemaIdConductor.optional(),
  trayectos: esquemaTrayectos.optional(),
  registradoPor: esquemaIdConductor,
  actualizado: z.iso.datetime({ message: "«actualizado» debe ser una fecha ISO 8601" }),
});

export const esquemaConfig = z.object({
  precioMensualPorConductor: numeroPositivo("precioMensualPorConductor"),
  diasReferencia: numeroPositivo("diasReferencia"),
  kmPorTrayecto: numeroPositivo("kmPorTrayecto"),
  bonoTribbuPorKm: numeroPositivo("bonoTribbuPorKm"),
  importeNoViene: z
    .number({ message: "importeNoViene debe ser un número" })
    .min(0, { message: "importeNoViene no puede ser negativo" }),
  anclaMiercoles: z.object({
    fechaLunes: esquemaFecha.refine((f) => diaSemana(f) === 1, {
      message: "La fecha ancla de los miércoles debe ser un lunes",
    }),
    conductor: esquemaIdConductor,
  }),
  saldoInicialDias: z
    .object({
      deudor: esquemaIdConductor,
      acreedor: esquemaIdConductor,
      dias: z
        .number({ message: "Los días del saldo inicial deben ser un número" })
        .int({ message: "Los días del saldo inicial deben ser un número entero" })
        .min(0, { message: "Los días del saldo inicial no pueden ser negativos" }),
    })
    .refine((s) => s.deudor !== s.acreedor, {
      message: "El deudor y el acreedor del saldo inicial deben ser distintos",
    }),
});

export const esquemaDatos = z
  .object({
    version: z.literal(1, { message: "Versión de datos no soportada (se esperaba 1)" }),
    config: esquemaConfig,
    personas: z.array(esquemaPersona),
    dias: z.record(
      z.string().refine(esFechaReal, {
        message: "Las claves de «dias» deben ser fechas YYYY-MM-DD válidas",
      }),
      esquemaRegistroDia,
    ),
    mesesCerrados: z.array(esquemaMes),
    reglasVistas: z.object({ yo: z.boolean(), ethan: z.boolean() }),
  })
  .superRefine((datos, ctx) => {
    // Ids de personas únicos.
    const ids = new Set<string>();
    datos.personas.forEach((p, i) => {
      if (ids.has(p.id)) {
        ctx.addIssue({ code: "custom", path: ["personas", i, "id"], message: `El id «${p.id}» está repetido` });
      }
      ids.add(p.id);
    });

    // Los conductores solo pueden ser "yo" y "ethan".
    datos.personas.forEach((p, i) => {
      if (p.conductor && !esquemaIdConductor.safeParse(p.id).success) {
        ctx.addIssue({
          code: "custom",
          path: ["personas", i, "id"],
          message: `«${p.id}» está marcado como conductor, pero los conductores solo pueden ser "yo" o "ethan"`,
        });
      }
    });

    // No se admiten sábados ni domingos (no existen en el sistema).
    for (const fecha of Object.keys(datos.dias)) {
      if (esFechaReal(fecha) && [0, 6].includes(diaSemana(fecha))) {
        ctx.addIssue({ code: "custom", path: ["dias", fecha], message: `${fecha} es fin de semana` });
      }
    }

    // `trayectos` solo puede contener ids de pasajeros existentes.
    const pasajeros = new Set(datos.personas.filter((p) => !p.conductor).map((p) => p.id));
    for (const [fecha, registro] of Object.entries(datos.dias)) {
      if (!registro.trayectos) continue;
      for (const trayecto of ["ida", "vuelta"] as const) {
        for (const id of Object.keys(registro.trayectos[trayecto])) {
          if (!pasajeros.has(id)) {
            ctx.addIssue({
              code: "custom",
              path: ["dias", fecha, "trayectos", trayecto, id],
              message: `«${id}» no es un pasajero existente`,
            });
          }
        }
      }
    }
  });

// ── Validación ───────────────────────────────────────────────────────────────

/** Los datos no cumplen el esquema de data.json (o no son JSON válido). */
export class ErrorDatosInvalidos extends Error {
  readonly detalles: string[];
  constructor(mensaje: string, detalles: string[] = []) {
    super(mensaje);
    this.name = "ErrorDatosInvalidos";
    this.detalles = detalles;
  }
}

function describirRuta(ruta: PropertyKey[]): string {
  return ruta.length === 0 ? "(raíz)" : ruta.map(String).join(".");
}

/** Valida un objeto ya parseado y lo devuelve tipado. Lanza ErrorDatosInvalidos con detalles en español. */
export function validarDatos(json: unknown): z.infer<typeof esquemaDatos> {
  const resultado = esquemaDatos.safeParse(json);
  if (resultado.success) return resultado.data;
  const detalles = resultado.error.issues.map((i) => `${describirRuta(i.path)}: ${i.message}`);
  throw new ErrorDatosInvalidos(`Los datos no son válidos: ${detalles.join("; ")}`, detalles);
}
