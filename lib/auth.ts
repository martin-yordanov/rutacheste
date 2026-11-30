import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import { decodificarSecreto, DURACION_SESION_SEGUNDOS, firmarToken, verificarToken } from "@/lib/token";
import type { IdConductor } from "@/lib/tipos";
import { registrarError } from "@/lib/registro";

export { verificarCredenciales } from "@/lib/credenciales";

export const NOMBRE_COOKIE_SESION = "rutacheste_sesion";

export interface Sesion {
  usuario: IdConductor;
  nombre: string;
}

/** Nombres visibles de los conductores (los mismos que en los datos iniciales). */
const NOMBRES: Record<IdConductor, string> = Object.fromEntries(
  crearDatosIniciales()
    .personas.filter((p) => p.conductor)
    .map((p) => [p.id, p.nombre]),
) as Record<IdConductor, string>;

export function nombreConductor(usuario: IdConductor): string {
  return NOMBRES[usuario] ?? usuario;
}

function secreto(): Uint8Array {
  return decodificarSecreto(process.env.AUTH_SECRET);
}

/** Firma el JWT y guarda la cookie de sesión. Solo en Server Actions o Route Handlers. */
export async function crearSesion(usuario: IdConductor): Promise<void> {
  const token = await firmarToken(usuario, secreto());
  (await cookies()).set(NOMBRE_COOKIE_SESION, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: DURACION_SESION_SEGUNDOS,
  });
}

/**
 * Lee y verifica la cookie de sesión. Devuelve null si no hay sesión, si el token no es válido
 * o ha caducado, o si AUTH_SECRET no está bien configurado.
 * Accede a cookies(): llámala solo desde código dinámico (detrás de <Suspense> en páginas).
 */
export async function obtenerSesion(): Promise<Sesion | null> {
  const token = (await cookies()).get(NOMBRE_COOKIE_SESION)?.value;
  if (!token) return null;
  let clave: Uint8Array;
  try {
    clave = secreto();
  } catch (error) {
    registrarError("No se puede verificar la sesión", error);
    return null;
  }
  const usuario = await verificarToken(token, clave);
  return usuario ? { usuario, nombre: nombreConductor(usuario) } : null;
}

/** Como obtenerSesion, pero redirige a /login si no hay sesión (para páginas). */
export async function requerirSesion(): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  return sesion;
}

/** Borra la cookie de sesión. Solo en Server Actions o Route Handlers. */
export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(NOMBRE_COOKIE_SESION);
}
