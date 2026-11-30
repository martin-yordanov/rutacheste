import { describe, expect, it, vi } from "vitest";

import {
  type ClienteGitHub,
  crearAlmacen,
  ErrorConfiguracion,
  ErrorConflicto,
  ErrorDatosInvalidos,
  ErrorGitHub,
  leerConfiguracionEntorno,
  leerDatos,
} from "@/lib/almacen";
import { crearDatosIniciales } from "@/lib/datosIniciales";
import type { Datos } from "@/lib/tipos";

import { datosV1 } from "./ayudantes";

// ── Doble de Octokit ─────────────────────────────────────────────────────────

function errorHttp(status: number, mensaje = `HTTP ${status}`) {
  return Object.assign(new Error(mensaje), { status });
}

function respuestaArchivo(contenido: string, sha = "sha-1") {
  return {
    data: {
      type: "file",
      encoding: "base64",
      sha,
      // GitHub parte el base64 en líneas de 60 caracteres.
      content: Buffer.from(contenido, "utf8").toString("base64").replace(/(.{60})/g, "$1\n"),
    },
  };
}

function respuestaDatos(datos: Datos, sha = "sha-1") {
  return respuestaArchivo(JSON.stringify(datos, null, 2), sha);
}

function crearDoble() {
  const getContent = vi.fn<ClienteGitHub["repos"]["getContent"]>();
  const createOrUpdateFileContents = vi.fn<ClienteGitHub["repos"]["createOrUpdateFileContents"]>();
  const octokit: ClienteGitHub = { repos: { getContent, createOrUpdateFileContents } };
  const almacen = crearAlmacen(octokit, {
    owner: "dueno",
    repo: "rutacheste-datos",
    ruta: "data.json",
    rama: "main",
    esperar: async () => {},
  });
  return { almacen, getContent, createOrUpdateFileContents };
}

function contenidoEscrito(llamada: Parameters<ClienteGitHub["repos"]["createOrUpdateFileContents"]>[0]): Datos {
  return JSON.parse(Buffer.from(llamada.content, "base64").toString("utf8")) as Datos;
}

const conDia = (motivo: string) => (d: Datos) => {
  d.dias["2026-12-08"] = {
    tipo: "sin_clase",
    motivo,
    registradoPor: "yo",
    actualizado: "2026-12-01T10:00:00.000Z",
  };
};

// ── leerDatos ────────────────────────────────────────────────────────────────

describe("leerDatos", () => {
  it("con 404 devuelve los datos iniciales y sha null", async () => {
    const { almacen, getContent } = crearDoble();
    getContent.mockRejectedValue(errorHttp(404));

    const resultado = await almacen.leerDatos();

    expect(resultado).toEqual({ datos: crearDatosIniciales(), sha: null });
    expect(getContent).toHaveBeenCalledWith({ owner: "dueno", repo: "rutacheste-datos", path: "data.json", ref: "main" });
  });

  it("decodifica correctamente tildes y eñes", async () => {
    const { almacen, getContent } = crearDoble();
    const datos = crearDatosIniciales();
    datos.personas[2].nombre = "Íñigo Muñoz";
    datos.dias["2026-12-08"] = {
      tipo: "sin_clase",
      motivo: "Inmaculada Concepción — festivo en España",
      registradoPor: "ethan",
      actualizado: "2026-12-01T10:00:00.000Z",
    };
    getContent.mockResolvedValue(respuestaDatos(datos, "abc"));

    const { datos: leidos, sha } = await almacen.leerDatos();

    expect(sha).toBe("abc");
    expect(leidos.personas[2].nombre).toBe("Íñigo Muñoz");
    expect(leidos.dias["2026-12-08"].motivo).toBe("Inmaculada Concepción — festivo en España");
  });

  it("con JSON inválido lanza ErrorDatosInvalidos", async () => {
    const { almacen, getContent } = crearDoble();
    getContent.mockResolvedValue(respuestaArchivo("{ esto no es json"));

    await expect(almacen.leerDatos()).rejects.toBeInstanceOf(ErrorDatosInvalidos);
  });

  it("con datos que no cumplen el esquema lanza ErrorDatosInvalidos", async () => {
    const { almacen, getContent } = crearDoble();
    const datos = crearDatosIniciales() as unknown as Record<string, unknown>;
    datos.mesesCerrados = ["diciembre"];
    getContent.mockResolvedValue(respuestaArchivo(JSON.stringify(datos)));

    await expect(almacen.leerDatos()).rejects.toThrow(/mesesCerrados/);
    await expect(almacen.leerDatos()).rejects.toBeInstanceOf(ErrorDatosInvalidos);
  });

  it("con 401 lanza ErrorGitHub mencionando el token", async () => {
    const { almacen, getContent } = crearDoble();
    getContent.mockRejectedValue(errorHttp(401, "Bad credentials"));

    const error = await almacen.leerDatos().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorGitHub);
    expect((error as ErrorGitHub).message).toMatch(/token/i);
    expect((error as ErrorGitHub).status).toBe(401);
  });
});

// ── guardarDatos ─────────────────────────────────────────────────────────────

describe("migración al leer", () => {
  it("(2) leer un data.json v1 devuelve la v2 sin hacer ningún commit", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaArchivo(JSON.stringify(datosV1(), null, 2), "sha-v1"));

    const { datos, sha } = await almacen.leerDatos();

    expect(sha).toBe("sha-v1");
    expect(datos.version).toBe(2);
    expect(datos.config.fechaInicio).toBe("2026-12-01");
    expect(datos.personas.find((p) => p.id === "david")?.estadoPorDefecto).toBe("sin_tribbu");
    expect(datos.reglasVistas).toEqual({ yo: true, ethan: false });
    expect(datos.dias).toEqual(datosV1().dias);
    expect(createOrUpdateFileContents).not.toHaveBeenCalled();
  });

  it("la siguiente escritura guarda la versión migrada", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaArchivo(JSON.stringify(datosV1()), "sha-v1"));
    createOrUpdateFileContents.mockResolvedValue({});

    await almacen.guardarDatos((d) => {
      d.reglasVistas.ethan = true;
    }, "marcar reglas como leídas", "ethan");

    const escrito = contenidoEscrito(createOrUpdateFileContents.mock.calls[0][0]);
    expect(createOrUpdateFileContents.mock.calls[0][0].sha).toBe("sha-v1");
    expect(escrito.version).toBe(2);
    expect(escrito.config.fechaInicio).toBe("2026-12-01");
    expect(escrito.reglasVistas).toEqual({ yo: true, ethan: true });
  });
});

describe("guardarDatos", () => {
  it("crea el archivo cuando no existe (PUT sin sha)", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockRejectedValue(errorHttp(404));
    createOrUpdateFileContents.mockResolvedValue({});

    const guardados = await almacen.guardarDatos(conDia("Inmaculada"), "crear datos", "yo");

    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
    const llamada = createOrUpdateFileContents.mock.calls[0][0];
    expect(llamada).not.toHaveProperty("sha");
    expect(llamada.branch).toBe("main");
    expect(contenidoEscrito(llamada)).toEqual(guardados);
    expect(guardados.dias["2026-12-08"].motivo).toBe("Inmaculada");
  });

  it("codifica en UTF-8 y formatea el JSON con 2 espacios", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockRejectedValue(errorHttp(404));
    createOrUpdateFileContents.mockResolvedValue({});

    await almacen.guardarDatos(conDia("Día de la Constitución, ñandú"), "festivo", "yo");

    const texto = Buffer.from(createOrUpdateFileContents.mock.calls[0][0].content, "base64").toString("utf8");
    expect(texto).toContain("Día de la Constitución, ñandú");
    expect(texto).toContain('\n  "config": {\n    "precioMensualPorConductor": 75,');
  });

  it("ante un 409 relee, reaplica el mutador y funciona en el segundo intento", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    const v1 = crearDatosIniciales();
    const v2 = crearDatosIniciales();
    v2.reglasVistas.ethan = true; // cambio hecho por otro entre medias
    getContent.mockResolvedValueOnce(respuestaDatos(v1, "sha-1")).mockResolvedValueOnce(respuestaDatos(v2, "sha-2"));
    createOrUpdateFileContents.mockRejectedValueOnce(errorHttp(409, "conflict")).mockResolvedValueOnce({});
    const mutador = vi.fn((d: Datos) => {
      d.reglasVistas.yo = true;
    });

    const guardados = await almacen.guardarDatos(mutador, "ver reglas", "yo");

    expect(getContent).toHaveBeenCalledTimes(2);
    expect(mutador).toHaveBeenCalledTimes(2);
    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(2);
    expect(createOrUpdateFileContents.mock.calls[0][0].sha).toBe("sha-1");
    expect(createOrUpdateFileContents.mock.calls[1][0].sha).toBe("sha-2");
    // Conserva el cambio ajeno y aplica el propio.
    expect(guardados.reglasVistas).toEqual({ yo: true, ethan: true });
  });

  it("trata un 422 por sha desactualizado como conflicto", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaDatos(crearDatosIniciales()));
    createOrUpdateFileContents
      .mockRejectedValueOnce(errorHttp(422, 'Invalid request. "sha" wasn\'t supplied.'))
      .mockResolvedValueOnce({});

    await almacen.guardarDatos(() => {}, "nada", "ethan");

    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(2);
  });

  it("con 409 tres veces seguidas lanza ErrorConflicto", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaDatos(crearDatosIniciales()));
    createOrUpdateFileContents.mockRejectedValue(errorHttp(409));

    await expect(almacen.guardarDatos(() => {}, "nada", "yo")).rejects.toBeInstanceOf(ErrorConflicto);
    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(3);
  });

  it("con un mutador que produce datos inválidos no llama a PUT y lanza ErrorDatosInvalidos", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaDatos(crearDatosIniciales()));

    const mutador = (d: Datos) => {
      d.dias["2026-12-01"] = {
        tipo: "lectivo",
        trayectos: { ida: { pepe: "tribbu" }, vuelta: {} }, // "pepe" no es pasajero
        registradoPor: "yo",
        actualizado: "2026-12-01T10:00:00.000Z",
      };
    };

    await expect(almacen.guardarDatos(mutador, "registrar día", "yo")).rejects.toBeInstanceOf(ErrorDatosInvalidos);
    expect(createOrUpdateFileContents).not.toHaveBeenCalled();
  });

  it("no modifica los datos leídos si el mutador devuelve un objeto nuevo", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaDatos(crearDatosIniciales()));
    createOrUpdateFileContents.mockResolvedValue({});

    const guardados = await almacen.guardarDatos(
      (d) => ({ ...d, mesesCerrados: ["2026-12"] }),
      "cerrar mes — 2026-12",
      "ethan",
    );

    expect(guardados.mesesCerrados).toEqual(["2026-12"]);
  });

  it("un 401 al escribir lanza ErrorGitHub mencionando el token", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockRejectedValue(errorHttp(404));
    createOrUpdateFileContents.mockRejectedValue(errorHttp(401));

    await expect(almacen.guardarDatos(() => {}, "nada", "yo")).rejects.toThrow(/token/i);
    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
  });

  it("el mensaje de commit tiene el formato [usuario] mensaje", async () => {
    const { almacen, getContent, createOrUpdateFileContents } = crearDoble();
    getContent.mockResolvedValue(respuestaDatos(crearDatosIniciales()));
    createOrUpdateFileContents.mockResolvedValue({});

    await almacen.guardarDatos(conDia("Inmaculada"), "registrar día — 2026-12-08", "ethan");

    expect(createOrUpdateFileContents.mock.calls[0][0].message).toBe("[ethan] registrar día — 2026-12-08");
  });
});

// ── Configuración ────────────────────────────────────────────────────────────

describe("configuración del entorno", () => {
  const entornoCompleto = { GITHUB_TOKEN: "t", GITHUB_OWNER: "o", GITHUB_REPO: "r" };

  it("si falta GITHUB_TOKEN lanza ErrorConfiguracion", () => {
    expect(() => leerConfiguracionEntorno({ ...entornoCompleto, GITHUB_TOKEN: "" })).toThrow(ErrorConfiguracion);
    expect(() => leerConfiguracionEntorno({ GITHUB_OWNER: "o", GITHUB_REPO: "r" })).toThrow(/GITHUB_TOKEN/);
  });

  it("leerDatos sin GITHUB_TOKEN lanza ErrorConfiguracion", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    vi.stubEnv("GITHUB_OWNER", "o");
    vi.stubEnv("GITHUB_REPO", "r");
    try {
      await expect(leerDatos()).rejects.toBeInstanceOf(ErrorConfiguracion);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("aplica los valores por defecto de ruta y rama", () => {
    expect(leerConfiguracionEntorno(entornoCompleto)).toMatchObject({ ruta: "data.json", rama: "main" });
  });
});
