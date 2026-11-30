import { describe, expect, it } from "vitest";

import { aplicarCambioLocal, construirCuadricula, datosParaCliente, diasSinRevisar, esSinRevisar } from "@/lib/calendario";
import { festivosDelMes } from "@/lib/festivos";
import { esLaborable, laborablesEntre, sumarMeses } from "@/lib/fechas";
import { fechaCorta, fechaLarga, marcaTiempo, nombreMes } from "@/lib/formato";

import { construirDatos, registro, trayectos } from "./ayudantes";

describe("construirCuadricula", () => {
  it("(12) diciembre de 2026: empieza el lunes 30 de noviembre (fuera del mes), siempre 5 columnas", () => {
    const semanas = construirCuadricula(2026, 12);
    expect(semanas).toHaveLength(5);
    expect(semanas.every((s) => s.length === 5)).toBe(true);
    expect(semanas[0][0]).toEqual({ fecha: "2026-11-30", delMes: false });
    expect(semanas[0][1]).toEqual({ fecha: "2026-12-01", delMes: true });
    expect(semanas[4][3]).toEqual({ fecha: "2026-12-31", delMes: true });
    expect(semanas[4][4]).toEqual({ fecha: "2027-01-01", delMes: false });
    expect(semanas.flat().filter((c) => c.delMes)).toHaveLength(23);
    expect(semanas.flat().every((c) => esLaborable(c.fecha))).toBe(true);
  });

  it("un mes que empieza en sábado no tiene una primera fila vacía", () => {
    const semanas = construirCuadricula(2026, 8); // 1 de agosto de 2026 es sábado
    expect(semanas[0][0]).toEqual({ fecha: "2026-08-03", delMes: true });
    expect(semanas.flat().filter((c) => c.delMes)).toHaveLength(21);
  });
});

describe("sin revisar", () => {
  const hoy = "2026-12-10";
  const datos = construirDatos({
    registros: {
      "2026-12-01": { trayectos: trayectos("tribbu") },
      "2026-12-08": { tipo: "sin_clase", motivo: "Festivo" },
    },
  });

  it("(13) solo días lectivos, pasados y sin registro", () => {
    expect(esSinRevisar(datos, "2026-12-02", hoy)).toBe(true); // pasado, sin registro
    expect(esSinRevisar(datos, "2026-12-01", hoy)).toBe(false); // registrado
    expect(esSinRevisar(datos, "2026-12-08", hoy)).toBe(false); // sin clase registrado
    expect(esSinRevisar(datos, "2026-12-10", hoy)).toBe(false); // hoy
    expect(esSinRevisar(datos, "2026-12-11", hoy)).toBe(false); // futuro
    expect(esSinRevisar(datos, "2026-12-05", hoy)).toBe(false); // sábado
    expect(esSinRevisar(datos, "2026-11-27", hoy)).toBe(false); // anterior a fechaInicio
  });

  it("diasSinRevisar sobre una lista", () => {
    expect(diasSinRevisar(datos, laborablesEntre("2026-12-01", "2026-12-31"), hoy)).toEqual([
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-07",
      "2026-12-09",
    ]);
  });
});

describe("aplicarCambioLocal (reductor optimista)", () => {
  const base = construirDatos({ registros: { "2026-12-08": { trayectos: trayectos("sin_tribbu"), conductorReal: "yo" } } });
  const comun = { registradoPor: "ethan" as const, actualizado: "2026-12-10T10:00:00.000Z" };

  it("guardar y borrar sin modificar el original", () => {
    const copia = structuredClone(base.dias);
    const guardado = aplicarCambioLocal(base.dias, { tipo: "guardar", fecha: "2026-12-02", registro: registro() });
    expect(guardado["2026-12-02"]).toEqual(registro());
    expect(aplicarCambioLocal(base.dias, { tipo: "borrar", fecha: "2026-12-08" })).toEqual({});
    expect(base.dias).toEqual(copia);
  });

  it("sinClase sobrescribe conservando trayectos, o solo rellena días sin registro", () => {
    const dias = [
      { fecha: "2026-12-08", motivo: "Festivo" },
      { fecha: "2026-12-09", motivo: "Festivo" },
    ];
    const todos = aplicarCambioLocal(base.dias, { tipo: "sinClase", dias, soloSinRegistro: false, ...comun });
    expect(todos["2026-12-08"]).toMatchObject({ tipo: "sin_clase", motivo: "Festivo", conductorReal: "yo" });
    expect(todos["2026-12-08"].trayectos).toEqual(trayectos("sin_tribbu"));
    const soloNuevos = aplicarCambioLocal(base.dias, { tipo: "sinClase", dias, soloSinRegistro: true, ...comun });
    expect(soloNuevos["2026-12-08"]).toEqual(base.dias["2026-12-08"]);
    expect(soloNuevos["2026-12-09"]).toMatchObject({ tipo: "sin_clase" });
  });
});

describe("datosParaCliente", () => {
  it("envía el mes completo y, de otros meses, solo los días que afectan al saldo", () => {
    const datos = construirDatos({
      registros: {
        "2026-11-26": { conductorReal: "ethan" }, // cambio de conductor, pero anterior a fechaInicio → no
        "2026-12-02": {},
        "2027-01-07": { conductorReal: "ethan" }, // jueves de Martin conducido por Ethan → afecta al saldo
        "2027-01-08": { conductorReal: "yo", trayectos: trayectos("no_viene") }, // conduce el previsto → no
        "2027-01-11": { tipo: "sin_clase", motivo: "X", conductorReal: "yo" }, // sin clase → no
      },
    });
    expect(Object.keys(datosParaCliente(datos, "2026-12").dias).sort()).toEqual(["2026-12-02", "2027-01-07"]);
  });
});

describe("festivosDelMes", () => {
  it("(8) diciembre de 2026: 8 y 25 de diciembre, nunca fines de semana (salida real de date-holidays)", () => {
    const festivos = festivosDelMes(2026, 12);
    const fechas = festivos.map((f) => f.fecha);
    expect(fechas).toContain("2026-12-08");
    expect(fechas).toContain("2026-12-25");
    expect(fechas.every(esLaborable)).toBe(true);
    // El 6 de diciembre (Constitución) cae en domingo en 2026: no aparece.
    expect(fechas).not.toContain("2026-12-06");
    expect(festivos).toEqual([
      { fecha: "2026-12-08", nombre: "La inmaculada concepción" },
      { fecha: "2026-12-25", nombre: "Navidad" },
    ]);
  });

  it("solo festivos públicos (no «Día de la Madre» ni Pascua) y en días laborables", () => {
    expect(festivosDelMes(2026, 5)).toEqual([{ fecha: "2026-05-01", nombre: "Día del Trabajador" }]);
    expect(festivosDelMes(2026, 4).map((f) => f.fecha)).toEqual(["2026-04-03", "2026-04-06"]);
    expect(festivosDelMes(2026, 2)).toEqual([]);
  });
});

describe("formato y utilidades de mes", () => {
  it("fechas en español", () => {
    expect(fechaLarga("2026-12-02")).toBe("miércoles, 2 de diciembre de 2026");
    expect(fechaCorta("2026-12-02")).toBe("2 dic");
    expect(nombreMes("2026-12")).toBe("Diciembre 2026");
    expect(marcaTiempo("2026-12-02T17:30:00.000Z")).toBe("2 dic, 18:30"); // invierno: UTC+1
    expect(marcaTiempo("2026-07-02T17:30:00.000Z")).toBe("2 jul, 19:30"); // verano: UTC+2
  });

  it("sumarMeses y laborablesEntre", () => {
    expect(sumarMeses("2026-12", 1)).toBe("2027-01");
    expect(sumarMeses("2026-01", -1)).toBe("2025-12");
    expect(sumarMeses("2026-06", -18)).toBe("2024-12");
    expect(laborablesEntre("2026-12-04", "2026-12-07")).toEqual(["2026-12-04", "2026-12-07"]);
    expect(laborablesEntre("2026-12-07", "2026-12-04")).toEqual([]);
  });
});
