import { beforeEach, describe, expect, it, vi } from "vitest";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import type { Datos } from "@/lib/tipos";

// Sesión y almacén simulados: nada de cookies reales ni llamadas a GitHub.
const { obtenerSesion, guardarDatos } = vi.hoisted(() => ({
  obtenerSesion: vi.fn(),
  guardarDatos: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ obtenerSesion }));
vi.mock("@/lib/almacen", async () => {
  const real = await vi.importActual<typeof import("@/lib/almacen")>("@/lib/almacen");
  return { ...real, guardarDatos };
});

const { marcarReglasVistas } = await import("@/app/_acciones/reglas");

describe("marcarReglasVistas", () => {
  beforeEach(() => {
    obtenerSesion.mockReset();
    guardarDatos.mockReset();
  });

  it("sin sesión se rechaza y no llama a guardarDatos", async () => {
    obtenerSesion.mockResolvedValue(null);

    const resultado = await marcarReglasVistas();

    expect(resultado).toEqual({ ok: false, error: "No has iniciado sesión" });
    expect(guardarDatos).not.toHaveBeenCalled();
  });

  it("con sesión llama a guardarDatos y marca solo al usuario de la sesión", async () => {
    obtenerSesion.mockResolvedValue({ usuario: "yo", nombre: "Martin" });
    let guardados: Datos | undefined;
    guardarDatos.mockImplementation(async (mutador: (d: Datos) => Datos | void) => {
      const datos = crearDatosIniciales();
      guardados = mutador(datos) ?? datos;
      return guardados;
    });

    const resultado = await marcarReglasVistas();

    expect(resultado).toEqual({ ok: true });
    expect(guardarDatos).toHaveBeenCalledTimes(1);
    expect(guardarDatos).toHaveBeenCalledWith(expect.any(Function), "marcar reglas como leídas", "yo");
    expect(guardados?.reglasVistas).toEqual({ yo: true, ethan: false });
  });

  it("si falla el guardado devuelve un error (el modal sigue abierto)", async () => {
    obtenerSesion.mockResolvedValue({ usuario: "ethan", nombre: "Ethan" });
    guardarDatos.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const resultado = await marcarReglasVistas();

    expect(resultado.ok).toBe(false);
  });
});
