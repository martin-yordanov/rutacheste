import { beforeEach, describe, expect, it, vi } from "vitest";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import { validarDatos } from "@/lib/esquema";
import type { Datos } from "@/lib/tipos";

import { registro, trayectos } from "./ayudantes";

// Sesión, almacén y refresco simulados: nada de cookies, GitHub ni Next reales.
const { obtenerSesion, guardarDatos, refresh } = vi.hoisted(() => ({
  obtenerSesion: vi.fn(),
  guardarDatos: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ obtenerSesion }));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/almacen", async () => {
  const real = await vi.importActual<typeof import("@/lib/almacen")>("@/lib/almacen");
  return { ...real, guardarDatos };
});

const { ErrorConflicto, ErrorGitHub } = await import("@/lib/almacen");
const { guardarDia, marcarRangoSinClase, precargarFestivos, borrarRegistroDia } = await import("@/app/_acciones/dias");

/** Estado del "repositorio" simulado y commits realizados. */
let estado: Datos;
let commits: { mensaje: string; usuario: string }[];

/** Simula guardarDatos como el real: copia, mutador, validación y "commit" solo si todo va bien. */
function prepararAlmacen(inicial: Datos = crearDatosIniciales()) {
  estado = structuredClone(inicial);
  commits = [];
  guardarDatos.mockImplementation(
    async (mutador: (d: Datos) => Datos | void, mensaje: string, usuario: string) => {
      const copia = structuredClone(estado);
      const validados = validarDatos(mutador(copia) ?? copia);
      estado = validados;
      commits.push({ mensaje, usuario });
      return validados;
    },
  );
}

const lectivo = { tipo: "lectivo" as const, conductorReal: "yo" as const, trayectos: trayectos("tribbu") };

beforeEach(() => {
  vi.clearAllMocks();
  obtenerSesion.mockResolvedValue({ usuario: "ethan", nombre: "Ethan" });
  prepararAlmacen();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("guardarDia", () => {
  it("(1) sin sesión → error y no llama a guardarDatos", async () => {
    obtenerSesion.mockResolvedValue(null);
    const r = await guardarDia("2026-12-02", lectivo);
    expect(r).toEqual({ ok: false, error: "No has iniciado sesión" });
    expect(guardarDatos).not.toHaveBeenCalled();
  });

  it("(2) en un mes cerrado → «El mes está cerrado»", async () => {
    prepararAlmacen({ ...crearDatosIniciales(), mesesCerrados: ["2026-12"] });
    expect(await guardarDia("2026-12-02", lectivo)).toEqual({ ok: false, error: "El mes está cerrado" });
    expect(commits).toHaveLength(0);
  });

  it("(3) rechaza un sábado, un pasajero inexistente o un estado inválido", async () => {
    expect((await guardarDia("2026-12-05", lectivo)).ok).toBe(false);
    expect(guardarDatos).not.toHaveBeenCalled();

    const conPepe = { ...lectivo, trayectos: { ida: { pepe: "tribbu" as const }, vuelta: {} } };
    expect(await guardarDia("2026-12-02", conPepe)).toEqual({ ok: false, error: "«pepe» no es un pasajero" });

    const estadoMalo = { ...lectivo, trayectos: { ida: { david: "volando" }, vuelta: {} } };
    // @ts-expect-error: estado inválido a propósito
    expect((await guardarDia("2026-12-02", estadoMalo)).ok).toBe(false);

    expect((await guardarDia("2026-13-01", lectivo)).ok).toBe(false);
    expect(commits).toHaveLength(0);
  });

  it("(4) «sin_clase» sin motivo (o con más de 60 caracteres) → rechazado", async () => {
    const sinMotivo = await guardarDia("2026-12-08", { ...lectivo, tipo: "sin_clase", motivo: "   " });
    expect(sinMotivo).toEqual({ ok: false, error: "Indica el motivo del día sin clase" });
    const largo = await guardarDia("2026-12-08", { ...lectivo, tipo: "sin_clase", motivo: "x".repeat(61) });
    expect(largo.ok).toBe(false);
    expect(guardarDatos).not.toHaveBeenCalled();
  });

  it("(5) válido → guarda con registradoPor y actualizado, commit con formato y refresco", async () => {
    const antes = Date.now();
    const entrada = {
      tipo: "lectivo" as const,
      motivo: "se ignora en lectivo",
      conductorReal: "ethan" as const,
      trayectos: trayectos("tribbu", { ida: { nico: "no_viene" }, vuelta: { david: "sin_tribbu" } }),
    };
    expect(await guardarDia("2026-12-02", entrada)).toEqual({ ok: true });

    const r = estado.dias["2026-12-02"];
    expect(r).toMatchObject({ tipo: "lectivo", motivo: null, conductorReal: "ethan", registradoPor: "ethan" });
    expect(r.trayectos).toEqual(entrada.trayectos);
    expect(Date.parse(r.actualizado)).toBeGreaterThanOrEqual(antes);
    expect(commits).toEqual([{ mensaje: "registrar día — 2026-12-02", usuario: "ethan" }]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("guarda un día sin clase con su motivo recortado", async () => {
    await guardarDia("2026-12-08", { ...lectivo, tipo: "sin_clase", motivo: "  Huelga  " });
    expect(estado.dias["2026-12-08"]).toMatchObject({ tipo: "sin_clase", motivo: "Huelga" });
  });

  it("(11) ErrorConflicto se traduce al mensaje en español", async () => {
    guardarDatos.mockRejectedValue(new ErrorConflicto());
    expect(await guardarDia("2026-12-02", lectivo)).toEqual({
      ok: false,
      error: "Otra persona ha guardado cambios a la vez. Recarga e inténtalo de nuevo.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("un 401 de GitHub se traduce al aviso del token; otros errores, a un mensaje genérico", async () => {
    guardarDatos.mockRejectedValueOnce(new ErrorGitHub("Bad credentials", 401));
    expect(await guardarDia("2026-12-02", lectivo)).toEqual({
      ok: false,
      error: "Problema con el token de GitHub; revisa si ha caducado.",
    });
    guardarDatos.mockRejectedValueOnce(new Error("detalle interno"));
    expect(await guardarDia("2026-12-02", lectivo)).toEqual({
      ok: false,
      error: "No se ha podido guardar. Inténtalo de nuevo.",
    });
  });
});

describe("marcarRangoSinClase", () => {
  it("(6) marca solo laborables, conserva trayectos y conductor de los días registrados y hace un commit", async () => {
    const inicial = crearDatosIniciales();
    inicial.dias["2026-12-22"] = registro({ conductorReal: "yo", trayectos: trayectos("sin_tribbu") });
    prepararAlmacen(inicial);

    const r = await marcarRangoSinClase("2026-12-21", "2027-01-08", "Vacaciones de Navidad");

    expect(r.ok && r.dias).toHaveLength(15);
    expect(Object.keys(estado.dias)).toHaveLength(15);
    expect(Object.keys(estado.dias).some((f) => ["2026-12-26", "2026-12-27", "2027-01-02"].includes(f))).toBe(false);
    expect(estado.dias["2026-12-22"]).toMatchObject({
      tipo: "sin_clase",
      motivo: "Vacaciones de Navidad",
      conductorReal: "yo",
      trayectos: trayectos("sin_tribbu"),
      registradoPor: "ethan",
    });
    expect(estado.dias["2027-01-08"]).toMatchObject({ tipo: "sin_clase", motivo: "Vacaciones de Navidad" });
    expect(commits).toEqual([
      { mensaje: "marcar sin clase — 2026-12-21 → 2027-01-08 (Vacaciones de Navidad)", usuario: "ethan" },
    ]);
  });

  it("(7) si toca un mes cerrado se rechaza entero", async () => {
    prepararAlmacen({ ...crearDatosIniciales(), mesesCerrados: ["2027-01"] });
    const r = await marcarRangoSinClase("2026-12-21", "2027-01-08", "Vacaciones de Navidad");
    expect(r).toEqual({ ok: false, error: "El mes está cerrado" });
    expect(estado.dias).toEqual({});
    expect(commits).toHaveLength(0);
  });

  it("rechaza rangos invertidos, sin laborables o de más de 31 laborables", async () => {
    expect((await marcarRangoSinClase("2026-12-10", "2026-12-01", "X")).ok).toBe(false);
    expect((await marcarRangoSinClase("2026-12-05", "2026-12-06", "X")).ok).toBe(false);
    expect((await marcarRangoSinClase("2026-12-01", "2027-02-15", "X")).ok).toBe(false);
    expect((await marcarRangoSinClase("2026-12-01", "2026-12-02", "")).ok).toBe(false);
    expect(guardarDatos).not.toHaveBeenCalled();
  });
});

describe("precargarFestivos", () => {
  it("(9) no sobrescribe días registrados y no hace commit si no hay nada que marcar", async () => {
    const inicial = crearDatosIniciales();
    inicial.dias["2026-12-08"] = registro({ trayectos: trayectos("sin_tribbu") });
    prepararAlmacen(inicial);

    const r = await precargarFestivos(2026, 12);
    expect(r).toEqual({
      ok: true,
      marcados: [{ fecha: "2026-12-25", nombre: "Navidad" }],
      saltados: [{ fecha: "2026-12-08", nombre: "La inmaculada concepción" }],
    });
    expect(estado.dias["2026-12-08"]).toEqual(inicial.dias["2026-12-08"]);
    expect(estado.dias["2026-12-25"]).toMatchObject({ tipo: "sin_clase", motivo: "Navidad", registradoPor: "ethan" });
    expect(commits).toEqual([{ mensaje: "precargar festivos — 2026-12", usuario: "ethan" }]);

    // Segunda vez: ya está todo registrado → ok, nada marcado y sin commit nuevo.
    const otra = await precargarFestivos(2026, 12);
    expect(otra).toMatchObject({ ok: true, marcados: [] });
    expect(commits).toHaveLength(1);
  });

  it("respeta el mes cerrado", async () => {
    prepararAlmacen({ ...crearDatosIniciales(), mesesCerrados: ["2026-12"] });
    expect(await precargarFestivos(2026, 12)).toEqual({ ok: false, error: "El mes está cerrado" });
  });
});

describe("(6) fechas anteriores a fechaInicio", () => {
  const ERROR = { ok: false, error: "Fecha anterior al inicio del sistema" };

  it("guardarDia, borrarRegistroDia, marcarRangoSinClase y precargarFestivos se rechazan", async () => {
    expect(await guardarDia("2026-11-30", lectivo)).toEqual(ERROR);
    expect(await borrarRegistroDia("2026-11-30")).toEqual(ERROR);
    // Un rango que empieza antes del inicio se rechaza entero.
    expect(await marcarRangoSinClase("2026-11-27", "2026-12-04", "Huelga")).toEqual(ERROR);
    expect(await precargarFestivos(2026, 11)).toEqual(ERROR);
    expect(estado.dias).toEqual({});
    expect(commits).toHaveLength(0);
  });

  it("el mismo día de fechaInicio sí se puede registrar", async () => {
    expect(await guardarDia("2026-12-01", lectivo)).toEqual({ ok: true });
  });
});

describe("borrarRegistroDia", () => {
  it("(10) elimina el registro con su commit", async () => {
    const inicial = crearDatosIniciales();
    inicial.dias["2026-12-02"] = registro({ conductorReal: "ethan" });
    prepararAlmacen(inicial);

    expect(await borrarRegistroDia("2026-12-02")).toEqual({ ok: true });
    expect(estado.dias["2026-12-02"]).toBeUndefined();
    expect(commits).toEqual([{ mensaje: "borrar registro — 2026-12-02", usuario: "ethan" }]);
  });

  it("(10) respeta la regla del mes cerrado", async () => {
    const inicial = crearDatosIniciales();
    inicial.dias["2026-12-02"] = registro();
    inicial.mesesCerrados = ["2026-12"];
    prepararAlmacen(inicial);

    expect(await borrarRegistroDia("2026-12-02")).toEqual({ ok: false, error: "El mes está cerrado" });
    expect(estado.dias["2026-12-02"]).toBeDefined();
    expect(commits).toHaveLength(0);
  });

  it("si el día no tenía registro no hace commit", async () => {
    expect(await borrarRegistroDia("2026-12-02")).toEqual({ ok: true });
    expect(commits).toHaveLength(0);
  });

  it("sin sesión → rechazado", async () => {
    obtenerSesion.mockResolvedValue(null);
    expect((await borrarRegistroDia("2026-12-02")).ok).toBe(false);
    expect(guardarDatos).not.toHaveBeenCalled();
  });
});
