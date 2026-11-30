"use server";

import { ErrorConflicto, ErrorGitHub, guardarDatos } from "@/lib/almacen";
import { obtenerSesion } from "@/lib/auth";

export type ResultadoAccion = { ok: true } | { ok: false; error: string };

/** Marca las reglas como leídas para el usuario de la sesión (se guarda en data.json). */
export async function marcarReglasVistas(): Promise<ResultadoAccion> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: "No has iniciado sesión" };

  const { usuario } = sesion;
  try {
    await guardarDatos(
      (datos) => {
        datos.reglasVistas[usuario] = true;
      },
      "marcar reglas como leídas",
      usuario,
    );
    return { ok: true };
  } catch (error) {
    console.error("No se han podido marcar las reglas como leídas:", error);
    const mensaje =
      error instanceof ErrorConflicto || error instanceof ErrorGitHub
        ? error.message
        : "No se ha podido guardar. Inténtalo de nuevo.";
    return { ok: false, error: mensaje };
  }
}
