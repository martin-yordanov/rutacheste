import { describe, expect, it } from "vitest";

import { crearDatosIniciales } from "@/lib/datosIniciales";
import { ErrorDatosInvalidos, validarDatos } from "@/lib/esquema";

const registro = {
  tipo: "lectivo" as const,
  registradoPor: "yo" as const,
  actualizado: "2026-12-02T18:30:00.000Z",
};

function conCambio(cambio: (d: Record<string, unknown> & ReturnType<typeof crearDatosIniciales>) => void) {
  const d = crearDatosIniciales() as Record<string, unknown> & ReturnType<typeof crearDatosIniciales>;
  cambio(d);
  return d;
}

describe("validarDatos", () => {
  it("acepta los datos iniciales", () => {
    expect(validarDatos(crearDatosIniciales())).toEqual(crearDatosIniciales());
  });

  it("acepta el ejemplo de CLAUDE.md", () => {
    const d = conCambio((d) => {
      d.dias["2026-12-02"] = {
        ...registro,
        motivo: null,
        conductorReal: "yo",
        trayectos: {
          ida: { david: "sin_tribbu", nico: "tribbu", carlos: "no_viene" },
          vuelta: { david: "sin_tribbu", nico: "tribbu", carlos: "no_viene" },
        },
      };
    });
    expect(() => validarDatos(d)).not.toThrow();
  });

  it.each([
    ["clave de día mal formada", (d: ReturnType<typeof conCambio>) => (d.dias["2026-12-1"] = registro)],
    ["fecha inexistente", (d: ReturnType<typeof conCambio>) => (d.dias["2026-02-30"] = registro)],
    ["sábado", (d: ReturnType<typeof conCambio>) => (d.dias["2026-12-05"] = registro)],
    [
      "pasajero inexistente en trayectos",
      (d: ReturnType<typeof conCambio>) =>
        (d.dias["2026-12-02"] = { ...registro, trayectos: { ida: { pepe: "tribbu" }, vuelta: {} } }),
    ],
    [
      "conductor dentro de trayectos",
      (d: ReturnType<typeof conCambio>) =>
        (d.dias["2026-12-02"] = { ...registro, trayectos: { ida: {}, vuelta: { ethan: "tribbu" } } }),
    ],
    ["precio negativo", (d: ReturnType<typeof conCambio>) => (d.config.precioMensualPorConductor = -1)],
    ["diasReferencia cero", (d: ReturnType<typeof conCambio>) => (d.config.diasReferencia = 0)],
    ["importeNoViene negativo", (d: ReturnType<typeof conCambio>) => (d.config.importeNoViene = -0.5)],
    ["mes mal formado", (d: ReturnType<typeof conCambio>) => (d.mesesCerrados = ["2026-13"])],
    [
      "no_viene como estado por defecto",
      (d: ReturnType<typeof conCambio>) =>
        ((d.personas[2] as Record<string, unknown>).estadoPorDefecto = "no_viene"),
    ],
    ["fechaInicio inválida", (d: ReturnType<typeof conCambio>) => (d.config.fechaInicio = "2026-12-32")],
    ["ancla que no es lunes", (d: ReturnType<typeof conCambio>) => (d.config.anclaMiercoles.fechaLunes = "2026-12-02")],
    ["versión desconocida", (d: ReturnType<typeof conCambio>) => ((d as Record<string, unknown>).version = 3)],
  ])("rechaza: %s", (_nombre, cambio) => {
    expect(() => validarDatos(conCambio(cambio))).toThrow(ErrorDatosInvalidos);
  });

  it("acepta importeNoViene = 0", () => {
    expect(() => validarDatos(conCambio((d) => (d.config.importeNoViene = 0)))).not.toThrow();
  });

  it("da mensajes en español con la ruta del error", () => {
    expect(() => validarDatos(conCambio((d) => (d.mesesCerrados = ["dic"])))).toThrow(
      /mesesCerrados\.0: El mes debe tener el formato YYYY-MM/,
    );
  });
});
