"use server";

import { guardarDatos } from "@/lib/almacen";
import { obtenerSesion } from "@/lib/auth";
import { MENSAJE_SIN_SESION, type ResultadoAccion, traducirError } from "@/lib/resultadoAccion";

/** Marca las reglas como leídas para el usuario de la sesión (se guarda en data.json). */
export async function marcarReglasVistas(): Promise<ResultadoAccion> {
  const sesion = await obtenerSesion();
  if (!sesion) return { ok: false, error: MENSAJE_SIN_SESION };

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
    return { ok: false, error: traducirError(error) };
  }
}
