import "server-only";

/**
 * Registro de errores del servidor SIN datos sensibles. Nunca se imprime el objeto de error completo
 * (los errores de Octokit llevan la petición, la respuesta y la causa), solo el nombre, el código HTTP,
 * el mensaje (con tokens y hashes ocultos y recortado) y, si existen, los detalles de validación.
 */

const LONGITUD_MAXIMA = 500;

/** Oculta tokens de GitHub, hashes bcrypt y cadenas base64 largas (secretos o hashes codificados). */
export function ocultarSecretos(texto: string): string {
  return texto
    .replace(/\b(github_pat_|ghp_|gho_|ghs_|ghu_)[A-Za-z0-9_]+/g, "[TOKEN OCULTO]")
    .replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, "[HASH OCULTO]")
    .replace(/[A-Za-z0-9+/]{40,}={0,2}/g, "[VALOR OCULTO]");
}

/** Descripción segura de un error, en una línea. */
export function describirError(error: unknown): string {
  if (!(error instanceof Error)) return `valor lanzado de tipo ${typeof error}`;
  const status = (error as { status?: unknown }).status;
  const detalles = (error as { detalles?: unknown }).detalles;
  const partes = [
    error.name,
    typeof status === "number" ? `(HTTP ${status})` : null,
    "—",
    error.message,
    Array.isArray(detalles) && detalles.length ? `[${detalles.slice(0, 10).join("; ")}]` : null,
  ].filter(Boolean);
  return ocultarSecretos(partes.join(" ")).slice(0, LONGITUD_MAXIMA);
}

/** console.error con contexto y descripción segura del error. */
export function registrarError(contexto: string, error: unknown): void {
  console.error(`[RutaCheste] ${contexto}: ${describirError(error)}`);
}
