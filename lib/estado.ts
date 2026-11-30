import "server-only";

import { ErrorConfiguracion, ErrorConflicto, ErrorDatosInvalidos, ErrorGitHub, leerDatos } from "@/lib/almacen";

export type EstadoAlmacen = { ok: true; existeArchivo: boolean } | { ok: false; error: string };

/** Comprueba la conexión con el almacén sin exponer el token ni el contenido de data.json. */
export async function comprobarAlmacen(): Promise<EstadoAlmacen> {
  try {
    const { sha } = await leerDatos();
    return { ok: true, existeArchivo: sha !== null };
  } catch (error) {
    const conocido =
      error instanceof ErrorConfiguracion ||
      error instanceof ErrorGitHub ||
      error instanceof ErrorDatosInvalidos ||
      error instanceof ErrorConflicto;
    if (!conocido) console.error("Error inesperado al comprobar el almacén:", error);
    return { ok: false, error: conocido ? error.message : "Error inesperado al leer los datos." };
  }
}
