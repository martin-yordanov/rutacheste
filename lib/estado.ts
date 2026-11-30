import "server-only";

import { ErrorConfiguracion, ErrorConflicto, ErrorDatosInvalidos, ErrorGitHub, leerDatos } from "@/lib/almacen";
import { registrarError } from "@/lib/registro";

export type EstadoAlmacen = { ok: true; existeArchivo: boolean } | { ok: false; error: string };

/** Mensaje apto para la UI de un error al leer los datos (sin exponer el token ni el contenido). */
export function mensajeErrorLectura(error: unknown): string {
  const conocido =
    error instanceof ErrorConfiguracion ||
    error instanceof ErrorGitHub ||
    error instanceof ErrorDatosInvalidos ||
    error instanceof ErrorConflicto;
  if (!conocido) registrarError("Error inesperado al leer los datos", error);
  return conocido ? error.message : "Error inesperado al leer los datos.";
}

/** Comprueba la conexión con el almacén sin exponer el token ni el contenido de data.json. */
export async function comprobarAlmacen(): Promise<EstadoAlmacen> {
  try {
    const { sha } = await leerDatos();
    return { ok: true, existeArchivo: sha !== null };
  } catch (error) {
    return { ok: false, error: mensajeErrorLectura(error) };
  }
}
