import { describe, expect, it } from "vitest";

import { crearDatosIniciales } from "@/lib/datosIniciales";

describe("crearDatosIniciales", () => {
  it("el conductor con id yo se llama Martin", () => {
    expect(crearDatosIniciales().personas.find((p) => p.id === "yo")).toEqual({
      id: "yo",
      nombre: "Martin",
      conductor: true,
    });
  });

  it("empieza vacío, con versión 2, fechaInicio y las reglas sin ver", () => {
    const d = crearDatosIniciales();
    expect(d.version).toBe(2);
    expect(d.config.fechaInicio).toBe("2026-12-01");
    expect(d.dias).toEqual({});
    expect(d.mesesCerrados).toEqual([]);
    expect(d.reglasVistas).toEqual({ yo: false, ethan: false });
  });

  it("David tiene «sin_tribbu» por defecto; Nico y Carlos, «tribbu»", () => {
    const estados = Object.fromEntries(
      crearDatosIniciales().personas.filter((p) => !p.conductor).map((p) => [p.id, p.estadoPorDefecto]),
    );
    expect(estados).toEqual({ david: "sin_tribbu", nico: "tribbu", carlos: "tribbu" });
  });

  it("devuelve un objeto nuevo cada vez", () => {
    expect(crearDatosIniciales()).not.toBe(crearDatosIniciales());
  });
});
