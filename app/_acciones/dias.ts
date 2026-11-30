"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { guardarDatos } from "@/lib/almacen";
import { obtenerSesion } from "@/lib/auth";
import { esAnteriorAlInicio, idsPasajeros } from "@/lib/calculo";
import { esquemaEstadoTrayecto, esquemaFecha, esquemaIdConductor, esquemaTipoDia } from "@/lib/esquema";
import { esFechaValida, esLaborable, laborablesEntre, mesDeFecha } from "@/lib/fechas";
import { type Festivo, festivosDelMes } from "@/lib/festivos";
import {
  ErrorMesCerrado,
  ErrorValidacion,
  MENSAJE_SIN_SESION,
  type ResultadoAccion,
  SinCambios,
  traducirError,
} from "@/lib/resultadoAccion";
import type { Datos, IdConductor, RegistroDia } from "@/lib/tipos";

// ── Validación de entrada ────────────────────────────────────────────────────

const MAX_MOTIVO = 60;
const MAX_DIAS_RANGO = 31;

const esquemaFechaLaborable = esquemaFecha.refine((f) => esFechaValida(f) && esLaborable(f), {
  message: "Solo se pueden registrar días laborables (lunes a viernes)",
});

const esquemaMotivo = z
  .string()
  .trim()
  .min(1, { message: "Indica el motivo del día sin clase" })
  .max(MAX_MOTIVO, { message: `El motivo no puede tener más de ${MAX_MOTIVO} caracteres` });

const esquemaEstados = z.record(z.string().min(1), esquemaEstadoTrayecto);

const esquemaEntradaDia = z
  .object({
    tipo: esquemaTipoDia,
    motivo: z.string().nullable().optional(),
    conductorReal: esquemaIdConductor,
    trayectos: z.object({ ida: esquemaEstados, vuelta: esquemaEstados }),
  })
  .transform((e, ctx) => {
    if (e.tipo === "lectivo") return { ...e, motivo: null };
    const motivo = esquemaMotivo.safeParse(e.motivo ?? "");
    if (!motivo.success) {
      ctx.addIssue({ code: "custom", message: motivo.error.issues[0].message, path: ["motivo"] });
      return z.NEVER;
    }
    return { ...e, motivo: motivo.data };
  });

export type EntradaDia = z.input<typeof esquemaEntradaDia>;

function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos no válidos";
}

// ── Comprobaciones dentro del mutador (sobre los datos recién leídos) ────────

const MENSAJE_ANTERIOR_INICIO = "Fecha anterior al inicio del sistema";

/** Rechaza cualquier escritura sobre días anteriores a config.fechaInicio (5.10). */
function comprobarDesdeInicio(datos: Datos, fechas: readonly string[]) {
  if (fechas.some((f) => esAnteriorAlInicio(f, datos.config))) throw new ErrorValidacion(MENSAJE_ANTERIOR_INICIO);
}

function comprobarMesAbierto(datos: Datos, fechas: readonly string[]) {
  if (fechas.some((f) => datos.mesesCerrados.includes(mesDeFecha(f)))) throw new ErrorMesCerrado();
}

function comprobarPasajeros(datos: Datos, trayectos: RegistroDia["trayectos"]) {
  const validos = new Set(idsPasajeros(datos));
  for (const t of ["ida", "vuelta"] as const) {
    for (const id of Object.keys(trayectos?.[t] ?? {})) {
      if (!validos.has(id)) throw new ErrorValidacion(`«${id}» no es un pasajero`);
    }
  }
}

/** Ejecuta una escritura (ya con la sesión comprobada) traduciendo errores y refrescando la página. */
async function escribir<T extends object>(
  usuario: IdConductor,
  operacion: (usuario: IdConductor) => Promise<T>,
): Promise<ResultadoAccion<T>> {
  try {
    const resultado = await operacion(usuario);
    refresh(); // vuelve a pintar la ruta actual con los datos recién guardados
    return { ok: true, ...resultado };
  } catch (error) {
    return { ok: false, error: traducirError(error) };
  }
}

// ── Acciones ─────────────────────────────────────────────────────────────────

/** Crea o sustituye el registro de un día. */
export async function guardarDia(fecha: string, entrada: EntradaDia): Promise<ResultadoAccion> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: MENSAJE_SIN_SESION };
  const f = esquemaFechaLaborable.safeParse(fecha);
  if (!f.success) return { ok: false, error: primerError(f.error) };
  const e = esquemaEntradaDia.safeParse(entrada);
  if (!e.success) return { ok: false, error: primerError(e.error) };

  return escribir(sesion.usuario, async (usuario) => {
    await guardarDatos(
      (datos) => {
        comprobarDesdeInicio(datos, [f.data]);
        comprobarMesAbierto(datos, [f.data]);
        comprobarPasajeros(datos, e.data.trayectos);
        datos.dias[f.data] = {
          tipo: e.data.tipo,
          motivo: e.data.motivo,
          conductorReal: e.data.conductorReal,
          trayectos: e.data.trayectos,
          registradoPor: usuario,
          actualizado: new Date().toISOString(),
        };
      },
      `registrar día — ${f.data}`,
      usuario,
    );
    return {};
  });
}

/**
 * Marca como "sin_clase" todos los laborables del rango. En días ya registrados solo cambia tipo y motivo
 * (conserva trayectos y conductorReal por si se vuelven a marcar como lectivos).
 */
export async function marcarRangoSinClase(
  desde: string,
  hasta: string,
  motivo: string,
): Promise<ResultadoAccion<{ dias: string[] }>> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: MENSAJE_SIN_SESION };
  const entrada = z
    .object({ desde: esquemaFecha, hasta: esquemaFecha, motivo: esquemaMotivo })
    .safeParse({ desde, hasta, motivo });
  if (!entrada.success) return { ok: false, error: primerError(entrada.error) };
  const d = entrada.data;
  if (d.desde > d.hasta) return { ok: false, error: "La fecha inicial no puede ser posterior a la final" };
  const dias = laborablesEntre(d.desde, d.hasta);
  if (dias.length === 0) return { ok: false, error: "El periodo no tiene días laborables" };
  if (dias.length > MAX_DIAS_RANGO) {
    return { ok: false, error: `El periodo no puede tener más de ${MAX_DIAS_RANGO} días laborables` };
  }

  return escribir(sesion.usuario, async (usuario) => {
    const actualizado = new Date().toISOString();
    await guardarDatos(
      (datos) => {
        comprobarDesdeInicio(datos, dias); // rechaza el rango entero
        comprobarMesAbierto(datos, dias);
        for (const fecha of dias) {
          datos.dias[fecha] = {
            ...datos.dias[fecha],
            tipo: "sin_clase",
            motivo: d.motivo,
            registradoPor: usuario,
            actualizado,
          };
        }
      },
      `marcar sin clase — ${d.desde} → ${d.hasta} (${d.motivo})`,
      usuario,
    );
    return { dias };
  });
}

/** Marca los festivos del mes como "sin_clase", solo en días sin registro previo. */
export async function precargarFestivos(
  año: number,
  mes: number,
): Promise<ResultadoAccion<{ marcados: Festivo[]; saltados: Festivo[] }>> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: MENSAJE_SIN_SESION };
  const entrada = z
    .object({ año: z.number().int().min(2000).max(2100), mes: z.number().int().min(1).max(12) })
    .safeParse({ año, mes });
  if (!entrada.success) return { ok: false, error: "Mes no válido" };
  const festivos = festivosDelMes(entrada.data.año, entrada.data.mes);
  const clave = `${entrada.data.año}-${String(entrada.data.mes).padStart(2, "0")}`;

  return escribir(sesion.usuario, async (usuario) => {
    let marcados: Festivo[] = [];
    let saltados: Festivo[] = [];
    const actualizado = new Date().toISOString();
    try {
      await guardarDatos(
        (datos) => {
          // Mes entero anterior al inicio → se rechaza; si empieza a mitad de mes, solo cuentan los posteriores.
          if (esAnteriorAlInicio(`${clave}-31`, datos.config)) throw new ErrorValidacion(MENSAJE_ANTERIOR_INICIO);
          comprobarMesAbierto(datos, [`${clave}-01`]);
          const validos = festivos.filter((f) => !esAnteriorAlInicio(f.fecha, datos.config));
          marcados = validos.filter((f) => datos.dias[f.fecha] === undefined);
          saltados = validos.filter((f) => datos.dias[f.fecha] !== undefined);
          if (marcados.length === 0) throw new SinCambios();
          for (const f of marcados) {
            datos.dias[f.fecha] = { tipo: "sin_clase", motivo: f.nombre, registradoPor: usuario, actualizado };
          }
        },
        `precargar festivos — ${clave}`,
        usuario,
      );
    } catch (error) {
      if (!(error instanceof SinCambios)) throw error; // sin nada que marcar: no hay commit
    }
    return { marcados, saltados };
  });
}

/** Elimina el registro de un día (vuelve a los valores por defecto). */
export async function borrarRegistroDia(fecha: string): Promise<ResultadoAccion> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: MENSAJE_SIN_SESION };
  const f = esquemaFechaLaborable.safeParse(fecha);
  if (!f.success) return { ok: false, error: primerError(f.error) };

  return escribir(sesion.usuario, async (usuario) => {
    try {
      await guardarDatos(
        (datos) => {
          comprobarDesdeInicio(datos, [f.data]);
          comprobarMesAbierto(datos, [f.data]);
          if (datos.dias[f.data] === undefined) throw new SinCambios();
          delete datos.dias[f.data];
        },
        `borrar registro — ${f.data}`,
        usuario,
      );
    } catch (error) {
      if (!(error instanceof SinCambios)) throw error;
    }
    return {};
  });
}
