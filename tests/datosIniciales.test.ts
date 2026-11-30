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

  it("empieza vacío, con versión 1 y las reglas sin ver", () => {
    const d = crearDatosIniciales();
    expect(d.version).toBe(1);
    expect(d.dias).toEqual({});
    expect(d.mesesCerrados).toEqual([]);
    expect(d.reglasVistas).toEqual({ yo: false, ethan: false });
  });

  it("devuelve un objeto nuevo cada vez", () => {
    expect(crearDatosIniciales()).not.toBe(crearDatosIniciales());
  });
});
