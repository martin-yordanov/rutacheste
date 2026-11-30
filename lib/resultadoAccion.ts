import "server-only";

import { ErrorConfiguracion, ErrorConflicto, ErrorDatosInvalidos, ErrorGitHub } from "@/lib/almacen";
import { registrarError } from "@/lib/registro";

/**
 * Utilidades comunes de las Server Actions (no pueden vivir en un archivo "use server",
 * que solo puede exportar funciones async).
 */

export type ResultadoAccion<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

/** La escritura afecta a un mes de `mesesCerrados`. */
export class ErrorMesCerrado extends Error {
  constructor() {
    super("El mes está cerrado");
    this.name = "ErrorMesCerrado";
  }
}

/** La entrada no es válida; el mensaje se muestra tal cual al usuario. */
export class ErrorValidacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorValidacion";
  }
}

/** Se lanza desde un mutador para abortar la escritura sin hacer commit (no hay nada que cambiar). */
export class SinCambios extends Error {
  constructor() {
    super("Sin cambios");
    this.name = "SinCambios";
  }
}

export const MENSAJE_SIN_SESION = "No has iniciado sesión";
export const MENSAJE_CONFLICTO = "Otra persona ha guardado cambios a la vez. Recarga e inténtalo de nuevo.";
export const MENSAJE_TOKEN = "Problema con el token de GitHub; revisa si ha caducado.";
export const MENSAJE_GENERICO = "No se ha podido guardar. Inténtalo de nuevo.";

/** Traduce cualquier error a un mensaje en español apto para la UI (nunca expone detalles internos). */
export function traducirError(error: unknown): string {
  if (error instanceof ErrorMesCerrado || error instanceof ErrorValidacion) return error.message;
  if (error instanceof ErrorConflicto) return MENSAJE_CONFLICTO;
  if (error instanceof ErrorGitHub && (error.status === 401 || error.status === 403)) return MENSAJE_TOKEN;
  if (error instanceof ErrorDatosInvalidos) {
    registrarError("Datos inválidos al guardar", error);
    return "Los datos no son válidos y no se han guardado.";
  }
  if (error instanceof ErrorConfiguracion) {
    registrarError("Error de configuración", error);
    return "El servidor no está bien configurado. Revisa las variables de entorno.";
  }
  registrarError("Error inesperado en una acción", error);
  return MENSAJE_GENERICO;
}
