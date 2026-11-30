import { describe, expect, it } from "vitest";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import { validarDatos } from "@/lib/esquema";
import { migrar } from "@/lib/migraciones";

import { datosV1 } from "./ayudantes";

describe("migrar", () => {
  it("(1) v1 → v2: estadoPorDefecto (David sin_tribbu), fechaInicio y el resto idéntico", () => {
    const v1 = datosV1();
    const copia = structuredClone(v1);
    const v2 = migrar(v1) as ReturnType<typeof crearDatosIniciales>;

    expect(v2.version).toBe(2);
    expect(v2.config).toEqual({ ...v1.config, fechaInicio: "2026-12-01" });
    expect(v2.personas).toEqual([
      { id: "yo", nombre: "Martin", conductor: true },
      { id: "ethan", nombre: "Ethan", conductor: true },
      { id: "david", nombre: "David", conductor: false, estadoPorDefecto: "sin_tribbu" },
      { id: "nico", nombre: "Nico", conductor: false, estadoPorDefecto: "tribbu" },
      { id: "carlos", nombre: "Carlos", conductor: false, estadoPorDefecto: "tribbu" },
    ]);
    expect(v2.dias).toEqual(v1.dias);
    expect(v2.mesesCerrados).toEqual(v1.mesesCerrados);
    expect(v2.reglasVistas).toEqual(v1.reglasVistas);
    expect(() => validarDatos(v2)).not.toThrow();
    expect(v1).toEqual(copia); // no modifica la entrada
  });

  it("los datos iniciales v2 coinciden con un v1 recién creado y migrado", () => {
    const v1 = { ...datosV1(), dias: {}, mesesCerrados: [], reglasVistas: { yo: false, ethan: false } };
    expect(migrar(v1)).toEqual(crearDatosIniciales());
  });

  it("no toca datos que ya son v2 ni valores que ya existen", () => {
    const v2 = crearDatosIniciales();
    expect(migrar(v2)).toEqual(v2);
    const v1 = datosV1();
    (v1.personas[3] as Record<string, unknown>).estadoPorDefecto = "sin_tribbu";
    expect((migrar(v1) as typeof v2).personas[3].estadoPorDefecto).toBe("sin_tribbu");
  });

  it("deja pasar lo que no sabe migrar (lo rechaza la validación)", () => {
    expect(migrar(null)).toBeNull();
    expect(migrar([1, 2])).toEqual([1, 2]);
    expect(migrar({ version: 99 })).toEqual({ version: 99 });
  });
});
