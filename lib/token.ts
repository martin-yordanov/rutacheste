import { jwtVerify, SignJWT } from "jose";

import { ErrorConfiguracion } from "@/lib/errores";
import { esquemaIdConductor } from "@/lib/esquema";
import type { IdConductor } from "@/lib/tipos";

/**
 * Lógica pura de los tokens de sesión (JWT HS256). No lee cookies ni variables de entorno:
 * el secreto se recibe como parámetro, así se puede testear y usar tanto en lib/auth.ts como en proxy.ts.
 * No contiene secretos, pero solo debe importarse desde código de servidor.
 */

export const EMISOR_TOKEN = "rutacheste";
export const AUDIENCIA_TOKEN = "rutacheste";
export const DURACION_SESION_SEGUNDOS = 30 * 24 * 60 * 60; // 30 días

const REGEX_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const BYTES_MINIMOS_SECRETO = 32;

/** Decodifica AUTH_SECRET (base64, ≥ 32 bytes). Lanza ErrorConfiguracion si falta o no es válido. */
export function decodificarSecreto(base64: string | undefined): Uint8Array {
  const limpio = base64?.trim() ?? "";
  if (!limpio) {
    throw new ErrorConfiguracion("Falta la variable de entorno AUTH_SECRET.");
  }
  if (limpio.length % 4 !== 0 || !REGEX_BASE64.test(limpio)) {
    throw new ErrorConfiguracion("AUTH_SECRET no es base64 válido.");
  }
  const bytes = new Uint8Array(Buffer.from(limpio, "base64"));
  if (bytes.length < BYTES_MINIMOS_SECRETO) {
    throw new ErrorConfiguracion(`AUTH_SECRET debe tener al menos ${BYTES_MINIMOS_SECRETO} bytes (tiene ${bytes.length}).`);
  }
  return bytes;
}

/** Firma un token de sesión para `usuario`. `ahora` (segundos Unix) solo se pasa en los tests. */
export async function firmarToken(
  usuario: IdConductor,
  secreto: Uint8Array,
  opciones: { duracionSegundos?: number; ahora?: number } = {},
): Promise<string> {
  const ahora = opciones.ahora ?? Math.floor(Date.now() / 1000);
  const duracion = opciones.duracionSegundos ?? DURACION_SESION_SEGUNDOS;
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(usuario)
    .setIssuer(EMISOR_TOKEN)
    .setAudience(AUDIENCIA_TOKEN)
    .setIssuedAt(ahora)
    .setExpirationTime(ahora + duracion)
    .sign(secreto);
}

/**
 * Verifica firma, algoritmo, emisor, audiencia y caducidad.
 * Devuelve el usuario si todo es correcto; null en cualquier otro caso (nunca lanza).
 */
export async function verificarToken(token: string | undefined, secreto: Uint8Array): Promise<IdConductor | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secreto, {
      algorithms: ["HS256"],
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      requiredClaims: ["sub", "exp"],
    });
    const usuario = esquemaIdConductor.safeParse(payload.sub);
    return usuario.success ? usuario.data : null;
  } catch {
    return null;
  }
}
