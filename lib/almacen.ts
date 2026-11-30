import "server-only";

import { Octokit } from "@octokit/rest";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import { ErrorConfiguracion } from "@/lib/errores";
import { ErrorDatosInvalidos, validarDatos } from "@/lib/esquema";
import { migrar } from "@/lib/migraciones";
import type { Datos } from "@/lib/tipos";

export { ErrorConfiguracion, ErrorDatosInvalidos };

// ── Errores ──────────────────────────────────────────────────────────────────

/** Otra escritura ha modificado data.json a la vez y no se ha podido guardar tras varios intentos. */
export class ErrorConflicto extends Error {
  constructor(mensaje = "Otra persona ha guardado cambios a la vez. Recarga la página e inténtalo de nuevo.") {
    super(mensaje);
    this.name = "ErrorConflicto";
  }
}

/** Cualquier otro fallo al hablar con la API de GitHub. */
export class ErrorGitHub extends Error {
  readonly status?: number;
  constructor(mensaje: string, status?: number, options?: { cause?: unknown }) {
    super(mensaje, options);
    this.name = "ErrorGitHub";
    this.status = status;
  }
}

// ── Tipos internos ───────────────────────────────────────────────────────────

/** Parte mínima de Octokit que usa el almacén (permite inyectar un doble en los tests). */
export interface ClienteGitHub {
  repos: {
    getContent(parametros: { owner: string; repo: string; path: string; ref?: string }): Promise<{ data: unknown }>;
    createOrUpdateFileContents(parametros: {
      owner: string;
      repo: string;
      path: string;
      branch?: string;
      message: string;
      content: string;
      sha?: string;
    }): Promise<unknown>;
  };
}

export interface OpcionesAlmacen {
  owner: string;
  repo: string;
  ruta: string;
  rama: string;
  /** Nº máximo de intentos de escritura ante conflictos (por defecto 3). */
  intentos?: number;
  /** Espera base entre reintentos en ms; crece linealmente (por defecto 200). */
  esperaBaseMs?: number;
  /** Función de espera (inyectable para tests). */
  esperar?: (ms: number) => Promise<void>;
}

export type Mutador = (datos: Datos) => Datos | void;

export interface Almacen {
  leerDatos(): Promise<{ datos: Datos; sha: string | null }>;
  guardarDatos(mutador: Mutador, mensaje: string, usuario: string): Promise<Datos>;
}

// ── Utilidades ───────────────────────────────────────────────────────────────

function statusDe(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 409, o 422 cuando GitHub se queja del sha (desactualizado o ausente). */
function esConflicto(error: unknown): boolean {
  const status = statusDe(error);
  if (status === 409) return true;
  return status === 422 && /sha/i.test(mensajeDe(error));
}

/** Convierte cualquier error de Octokit en un ErrorGitHub con mensaje en español. */
function envolverError(error: unknown, accion: string): Error {
  if (
    error instanceof ErrorGitHub ||
    error instanceof ErrorDatosInvalidos ||
    error instanceof ErrorConflicto ||
    error instanceof ErrorConfiguracion
  ) {
    return error;
  }
  const status = statusDe(error);
  if (status === 401 || status === 403) {
    return new ErrorGitHub(
      `GitHub ha rechazado el acceso al ${accion} (${status}). Revisa o renueva el token GITHUB_TOKEN ` +
        "(debe tener permiso Contents: Read and write sobre el repo de datos y no estar caducado).",
      status,
      { cause: error },
    );
  }
  if (status === 404) {
    return new ErrorGitHub(
      `No se encuentra el repositorio o la rama al ${accion} (404). Revisa GITHUB_OWNER, GITHUB_REPO y GITHUB_BRANCH.`,
      status,
      { cause: error },
    );
  }
  const sufijo = status ? ` (${status})` : "";
  return new ErrorGitHub(`Error de GitHub al ${accion}${sufijo}: ${mensajeDe(error)}`, status, { cause: error });
}

function decodificarBase64(contenido: string): string {
  return Buffer.from(contenido, "base64").toString("utf8");
}

function codificarBase64(texto: string): string {
  return Buffer.from(texto, "utf8").toString("base64");
}

function serializar(datos: Datos): string {
  return JSON.stringify(datos, null, 2) + "\n";
}

const esperarPorDefecto = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

// ── Almacén ──────────────────────────────────────────────────────────────────

/** Crea un almacén sobre un cliente de GitHub concreto. Uso interno y tests. */
export function crearAlmacen(octokit: ClienteGitHub, opciones: OpcionesAlmacen): Almacen {
  const { owner, repo, ruta, rama } = opciones;
  const intentos = opciones.intentos ?? 3;
  const esperaBaseMs = opciones.esperaBaseMs ?? 200;
  const esperar = opciones.esperar ?? esperarPorDefecto;

  async function leerDatos(): Promise<{ datos: Datos; sha: string | null }> {
    let data: unknown;
    try {
      const respuesta = await octokit.repos.getContent({ owner, repo, path: ruta, ref: rama });
      data = respuesta.data;
    } catch (error) {
      // 404 del archivo: aún no existe, se parte de los datos iniciales.
      // (Si lo que falta es el repo o la rama, el PUT posterior fallará con un error claro.)
      if (statusDe(error) === 404) return { datos: crearDatosIniciales(), sha: null };
      throw envolverError(error, "leer los datos");
    }

    if (
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data) ||
      (data as { type?: unknown }).type !== "file"
    ) {
      throw new ErrorGitHub(`«${ruta}» no es un archivo en el repositorio de datos.`);
    }
    const archivo = data as { content?: unknown; encoding?: unknown; sha?: unknown };
    if (typeof archivo.sha !== "string" || typeof archivo.content !== "string" || archivo.encoding !== "base64") {
      throw new ErrorGitHub(`GitHub no ha devuelto el contenido de «${ruta}» (¿archivo demasiado grande?).`);
    }

    let json: unknown;
    try {
      json = JSON.parse(decodificarBase64(archivo.content));
    } catch {
      // No se incluye el mensaje de JSON.parse: contiene un fragmento del contenido de data.json.
      throw new ErrorDatosInvalidos(`«${ruta}» no contiene JSON válido.`);
    }
    // Las versiones antiguas se migran en memoria; se guardan migradas en la siguiente escritura.
    return { datos: validarDatos(migrar(json)), sha: archivo.sha };
  }

  async function guardarDatos(mutador: Mutador, mensaje: string, usuario: string): Promise<Datos> {
    for (let intento = 1; intento <= intentos; intento++) {
      const { datos, sha } = await leerDatos();

      const copia = structuredClone(datos);
      const resultado = mutador(copia) ?? copia;
      const validados = validarDatos(resultado); // si no son válidos, lanza y no se escribe nada

      try {
        await octokit.repos.createOrUpdateFileContents({
          owner,
          repo,
          path: ruta,
          branch: rama,
          message: `[${usuario}] ${mensaje}`,
          content: codificarBase64(serializar(validados)),
          ...(sha ? { sha } : {}),
        });
        return validados;
      } catch (error) {
        if (!esConflicto(error)) throw envolverError(error, "guardar los datos");
        if (intento < intentos) await esperar(esperaBaseMs * intento);
      }
    }
    throw new ErrorConflicto();
  }

  return { leerDatos, guardarDatos };
}

// ── Instancia por defecto (variables de entorno) ─────────────────────────────

const VARIABLES_OBLIGATORIAS = ["GITHUB_TOKEN", "GITHUB_OWNER", "GITHUB_REPO"] as const;

/** Lee y valida las variables de entorno del almacén. Lanza ErrorConfiguracion si falta alguna. */
export function leerConfiguracionEntorno(entorno: Record<string, string | undefined> = process.env) {
  const faltan = VARIABLES_OBLIGATORIAS.filter((v) => !entorno[v]?.trim());
  if (faltan.length > 0) {
    throw new ErrorConfiguracion(
      `Faltan variables de entorno: ${faltan.join(", ")}. Revisa .env.local (en local) o la configuración del proyecto en Vercel.`,
    );
  }
  return {
    token: entorno.GITHUB_TOKEN!.trim(),
    owner: entorno.GITHUB_OWNER!.trim(),
    repo: entorno.GITHUB_REPO!.trim(),
    ruta: entorno.GITHUB_DATA_PATH?.trim() || "data.json",
    rama: entorno.GITHUB_BRANCH?.trim() || "main",
  };
}

/** fetch sin caché: los datos tienen que estar siempre frescos. */
const fetchSinCache: typeof fetch = (entrada, init) => fetch(entrada, { ...init, cache: "no-store" });

function almacenPorDefecto(): Almacen {
  const { token, owner, repo, ruta, rama } = leerConfiguracionEntorno();
  const octokit = new Octokit({ auth: token, userAgent: "rutacheste", request: { fetch: fetchSinCache } });
  return crearAlmacen(octokit, { owner, repo, ruta, rama });
}

/** Lee data.json del repo de datos. Si no existe, devuelve los datos iniciales con sha = null. */
export async function leerDatos(): Promise<{ datos: Datos; sha: string | null }> {
  return almacenPorDefecto().leerDatos();
}

/**
 * Aplica `mutador` sobre una copia de los datos actuales y guarda el resultado como un commit
 * `[usuario] mensaje`. Reintenta ante conflictos de sha (hasta 3 intentos).
 */
export async function guardarDatos(mutador: Mutador, mensaje: string, usuario: string): Promise<Datos> {
  return almacenPorDefecto().guardarDatos(mutador, mensaje, usuario);
}
