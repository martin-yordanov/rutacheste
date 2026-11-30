import { describe, expect, it } from "vitest";

import {
  conductorPrevisto,
  formatearEuros,
  importeTrayecto,
  preciosDesdeConfig,
  redondearCentimos,
  registroEfectivo,
  resumenDia,
  resumenMes,
  resumenPeriodo,
  type ResumenPeriodo,
  saldoDiasDebidos,
  textoSaldo,
} from "@/lib/calculo";
import { crearDatosIniciales } from "@/lib/datosIniciales";
import { prepararTextosReglas } from "@/lib/reglas";
import type { IdConductor, RegistroDia } from "@/lib/tipos";

import { construirDatos, fechasPorConductor, porDefecto, registro, trayectos } from "./ayudantes";

const configPorDefecto = () => crearDatosIniciales().config;
const personas = crearDatosIniciales().personas;
const DESDE = "2026-12-01"; // fechaInicio

/** Importe redondeado de un par pasajero → conductor. */
const importe = (r: ResumenPeriodo, pasajero: string, conductor: IdConductor) =>
  r.pagos.find((p) => p.pasajero === pasajero && p.conductor === conductor)!.importe;

/** Registros "sin_tribbu" para todas las fechas indicadas. */
const todosSinTribbu = (fechas: string[]) =>
  Object.fromEntries(fechas.map((f) => [f, { trayectos: trayectos("sin_tribbu") }])) as Record<
    string,
    Partial<RegistroDia>
  >;

// ── Precios y formato ────────────────────────────────────────────────────────

describe("preciosDesdeConfig", () => {
  it("con la config por defecto", () => {
    const p = preciosDesdeConfig(configPorDefecto());
    expect(p.tarifaDiaria).toBeCloseTo(6.818182, 6);
    expect(p.precioTrayecto).toBeCloseTo(3.409091, 6);
    expect(p.descuentoTribbu).toBeCloseTo(2, 10);
    expect(p.importeTribbu).toBeCloseTo(1.409091, 6);
    expect(p.importeSinTribbu).toBeCloseTo(3.409091, 6);
    expect(p.importeNoViene).toBe(2);
  });
});

describe("formatearEuros", () => {
  it("formatea con formato es-ES", () => {
    expect(formatearEuros(3.409091)).toBe("3,41 €");
    expect(formatearEuros(75)).toBe("75,00 €");
    expect(formatearEuros(0)).toBe("0,00 €");
    expect(formatearEuros(-0)).toBe("0,00 €");
  });

  it("sin decimales si es entero, cuando se pide", () => {
    expect(formatearEuros(75, { sinDecimalesSiEntero: true })).toBe("75 €");
    expect(formatearEuros(2.5, { sinDecimalesSiEntero: true })).toBe("2,50 €");
  });
});

describe("prepararTextosReglas", () => {
  it("genera los importes de las reglas a partir de config (sin saldo de días)", () => {
    const { config } = crearDatosIniciales();
    const textos = prepararTextosReglas(config, personas);
    expect(textos).toEqual({
      nombreYo: "Martin",
      nombreEthan: "Ethan",
      precioMensual: "75 €",
      diasReferencia: "22",
      precioTrayecto: "3,41 €",
      descuentoTribbu: "2,00 €",
      importeTribbu: "1,41 €",
      importeNoViene: "2,00 €",
      sinTribbuPorDefecto: "David",
      sinTribbuPorDefectoVarios: false,
    });
    expect(textos).not.toHaveProperty("saldoDias");
  });
});

// ── Calendario ───────────────────────────────────────────────────────────────

describe("conductorPrevisto", () => {
  it.each([
    ["2026-11-30", "ethan"], // lunes
    ["2026-12-01", "ethan"], // martes
    ["2026-12-02", "yo"], // miércoles de la semana ancla
    ["2026-12-03", "yo"], // jueves
    ["2026-12-04", "yo"], // viernes
    ["2026-12-09", "ethan"], // miércoles, semana +1
    ["2026-12-16", "yo"], // miércoles, semana +2
    ["2026-11-25", "ethan"], // miércoles, semana −1
    ["2026-11-18", "yo"], // miércoles, semana −2
  ])("%s → %s", (fecha, esperado) => {
    expect(conductorPrevisto(fecha, configPorDefecto())).toBe(esperado);
  });

  it("con un sábado o domingo lanza un error", () => {
    expect(() => conductorPrevisto("2026-12-05", configPorDefecto())).toThrow(/no es un día laborable/);
    expect(() => conductorPrevisto("2026-12-06", configPorDefecto())).toThrow();
  });

  it("respeta el conductor del ancla en config", () => {
    const config = { ...configPorDefecto(), anclaMiercoles: { fechaLunes: "2026-11-30", conductor: "ethan" as const } };
    expect(conductorPrevisto("2026-12-02", config)).toBe("ethan");
    expect(conductorPrevisto("2026-12-09", config)).toBe("yo");
  });
});

// ── Registro efectivo y día ──────────────────────────────────────────────────

describe("registroEfectivo y resumenDia", () => {
  it("sin registro: lectivo, conductor previsto y estados por defecto (David 🚗, resto ✅)", () => {
    const r = registroEfectivo(construirDatos(), "2026-12-03");
    expect(r).toEqual({
      fecha: "2026-12-03",
      tipo: "lectivo",
      motivo: null,
      conductorPrevisto: "yo",
      conductorReal: "yo",
      trayectos: porDefecto(),
      registrado: false,
    });
  });

  it("(19) un pasajero ausente en un trayecto toma su estado por defecto; sin conductorReal → previsto", () => {
    const datos = construirDatos({
      registros: { "2026-12-01": { trayectos: { ida: { carlos: "sin_tribbu" }, vuelta: { nico: "no_viene" } } } },
    });
    const r = registroEfectivo(datos, "2026-12-01");
    expect(r.registrado).toBe(true);
    expect(r.conductorReal).toBe("ethan");
    expect(r.trayectos.ida).toEqual({ david: "sin_tribbu", nico: "tribbu", carlos: "sin_tribbu" });
    expect(r.trayectos.vuelta).toEqual({ david: "sin_tribbu", nico: "no_viene", carlos: "tribbu" });

    const dia = resumenDia(datos, "2026-12-01");
    const p = preciosDesdeConfig(datos.config);
    expect(dia.pasajeros.find((x) => x.id === "carlos")!.importe).toBeCloseTo(p.importeSinTribbu + p.importeTribbu, 10);
    expect(dia.cambioConductor).toBe(false);
  });

  it("(4) David ausente en un trayecto → ese trayecto cuenta como sin_tribbu", () => {
    const datos = construirDatos({
      registros: { "2026-12-03": { trayectos: { ida: { david: "no_viene" }, vuelta: { nico: "tribbu" } } } },
    });
    const dia = resumenDia(datos, "2026-12-03");
    const david = dia.pasajeros.find((x) => x.id === "david")!;
    expect(david.vuelta).toBe("sin_tribbu");
    const p = preciosDesdeConfig(datos.config);
    expect(david.importe).toBeCloseTo(p.importeNoViene + p.importeSinTribbu, 10);
  });

  it("un estado por defecto ausente en la ficha vale tribbu", () => {
    const datos = construirDatos();
    delete datos.personas[2].estadoPorDefecto; // david sin campo
    expect(registroEfectivo(datos, "2026-12-01").trayectos.ida.david).toBe("tribbu");
  });

  it("cambioConductor solo en días lectivos", () => {
    const datos = construirDatos({
      registros: {
        "2026-12-03": { conductorReal: "ethan" },
        "2026-12-04": { tipo: "sin_clase", motivo: "Huelga", conductorReal: "ethan" },
      },
    });
    expect(resumenDia(datos, "2026-12-03").cambioConductor).toBe(true);
    expect(resumenDia(datos, "2026-12-04").cambioConductor).toBe(false);
  });
});

describe("importeTrayecto", () => {
  it("(11) con kmPorTrayecto = 100 un trayecto tribbu vale 0,00 € (nunca negativo)", () => {
    const p = preciosDesdeConfig({ ...configPorDefecto(), kmPorTrayecto: 100 });
    expect(importeTrayecto("tribbu", p)).toBe(0);
    expect(formatearEuros(importeTrayecto("tribbu", p))).toBe("0,00 €");
  });

  it("(13) a no_viene nunca se le aplica el descuento Tribbu", () => {
    for (const kmPorTrayecto of [1, 50, 100, 500]) {
      const p = preciosDesdeConfig({ ...configPorDefecto(), kmPorTrayecto });
      expect(importeTrayecto("no_viene", p)).toBe(2);
    }
    const p = preciosDesdeConfig({ ...configPorDefecto(), importeNoViene: 1.5 });
    expect(importeTrayecto("no_viene", p)).toBe(1.5);
  });
});

// ── Valores de referencia (5.9) ──────────────────────────────────────────────

describe("valores de referencia de CLAUDE.md 5.9", () => {
  const config = configPorDefecto();

  it("(5) 22 lectivos (11 + 11), todos sin_tribbu → 75,00 €", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 11, ethan: 11 });
    const r = resumenPeriodo(construirDatos({ registros: todosSinTribbu(f.todas) }), f.todas);
    expect(r.diasLectivos).toHaveLength(22);
    expect(r.diasPorConductorPrevisto).toEqual({ yo: 11, ethan: 11 });
    for (const p of r.pagos) expect(p.importe).toBe(75);
    expect(r.totalPorConductor).toEqual({ yo: 225, ethan: 225 });
  });

  it("(6) 22 lectivos sin registros → David 75,00 € a cada conductor; Nico y Carlos, 31,00 €", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 11, ethan: 11 });
    const r = resumenPeriodo(construirDatos(), f.todas);
    for (const p of r.pagos) {
      if (p.pasajero === "david") {
        expect(p.importe).toBe(75);
        expect(p.trayectosSinTribbu).toBe(22);
      } else {
        expect(p.importe).toBe(31);
        expect(p.trayectosTribbu).toBe(22);
      }
    }
    expect(r.totalPorPasajero).toEqual({ david: 150, nico: 62, carlos: 62 });
  });

  it("(7) un pasajero no_viene ida y vuelta 2 días de Ethan → 69,36 € a Ethan y 75,00 € a Martin", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 11, ethan: 11 });
    const registros = todosSinTribbu(f.todas);
    for (const fecha of f.ethan.slice(0, 2)) {
      registros[fecha] = { trayectos: trayectos("sin_tribbu", { ida: { nico: "no_viene" }, vuelta: { nico: "no_viene" } }) };
    }
    const r = resumenPeriodo(construirDatos({ registros }), f.todas);
    expect(importe(r, "nico", "ethan")).toBe(69.36);
    expect(importe(r, "nico", "yo")).toBe(75);
    expect(importe(r, "david", "ethan")).toBe(75);
  });

  it("(8) un día de Ethan un pasajero solo va a la ida → 73,59 € a Ethan", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 11, ethan: 11 });
    const registros = todosSinTribbu(f.todas);
    registros[f.ethan[0]] = { trayectos: trayectos("sin_tribbu", { vuelta: { carlos: "no_viene" } }) };
    const r = resumenPeriodo(construirDatos({ registros }), f.todas);
    expect(importe(r, "carlos", "ethan")).toBe(73.59);
    expect(importe(r, "carlos", "yo")).toBe(75);
  });

  it("(9) 12 lectivos (6 + 6), todos sin_tribbu → 40,91 €", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 6, ethan: 6 });
    const r = resumenPeriodo(construirDatos({ registros: todosSinTribbu(f.todas) }), f.todas);
    for (const p of r.pagos) expect(p.importe).toBe(40.91);
  });

  it("(10) Ethan conduce un jueves → el dinero va a yo y el saldo pasa de 9 a 10", () => {
    const datos = construirDatos({ registros: { "2026-12-03": { conductorReal: "ethan" } } });
    const r = resumenPeriodo(datos, ["2026-12-03"]);
    expect(importe(r, "david", "yo")).toBe(6.82); // 2 × 3,409091 (sin Tribbu por defecto)
    expect(importe(r, "nico", "yo")).toBe(2.82); // 2 × 1,409091
    expect(importe(r, "carlos", "yo")).toBe(2.82);
    expect(r.totalPorConductor.ethan).toBe(0);
    expect(saldoDiasDebidos(construirDatos())).toMatchObject({ deudor: "yo", acreedor: "ethan", dias: 9 });
    expect(saldoDiasDebidos(datos)).toMatchObject({ deudor: "yo", acreedor: "ethan", dias: 10 });
    expect(saldoDiasDebidos(datos).movimientos).toEqual([{ fecha: "2026-12-03", debe: "yo", a: "ethan" }]);
  });

  it("(11) kmPorTrayecto = 100 → los trayectos tribbu suman 0,00 €", () => {
    const f = fechasPorConductor(config, DESDE, { yo: 3, ethan: 3 });
    const r = resumenPeriodo(construirDatos({ config: { kmPorTrayecto: 100 } }), f.todas);
    expect(r.totalPorPasajero.nico).toBe(0);
    expect(r.totalPorPasajero.carlos).toBe(0);
    // David no usa Tribbu: 6 trayectos completos con cada conductor → 20,45 + 20,45 (suma de pares redondeados, 5.7).
    expect(r.totalPorPasajero.david).toBe(40.9);
  });
});

// ── Reglas adicionales ───────────────────────────────────────────────────────

describe("resumenPeriodo", () => {
  it("(12) un día sin_clase vale 0 €, no cuenta como lectivo y aparece con su motivo", () => {
    const datos = construirDatos({
      registros: { "2026-12-08": { tipo: "sin_clase", motivo: "Inmaculada Concepción", trayectos: trayectos("sin_tribbu") } },
    });
    const r = resumenPeriodo(datos, ["2026-12-07", "2026-12-08"]);
    expect(r.diasLectivos).toEqual(["2026-12-07"]);
    expect(r.diasSinClase).toEqual([{ fecha: "2026-12-08", motivo: "Inmaculada Concepción" }]);
    expect(r.diasPorConductorPrevisto).toEqual({ yo: 0, ethan: 1 });
    const dia = r.detalleDias.find((d) => d.fecha === "2026-12-08")!;
    expect(dia.total).toBe(0);
    expect(dia.pasajeros.every((p) => p.importe === 0)).toBe(true);
    // Solo el lunes 7 (Ethan, todo tribbu) suma: 2 × 1,409091 por pasajero.
    // Solo el lunes 7 (Ethan, estados por defecto) suma: David 2 × 3,409091; Nico y Carlos 2 × 1,409091.
    expect(r.totalPorConductor).toEqual({ yo: 0, ethan: 12.46 });
  });

  it("(14) redondeo: 7 trayectos tribbu → 9,86 € (no 7 × 1,41 = 9,87 €)", () => {
    // 4 días de Martin; el último, vuelta "no_viene" con importe 0 para aislar los 7 trayectos tribbu.
    const f = fechasPorConductor(configPorDefecto(), DESDE, { yo: 4, ethan: 0 });
    const datos = construirDatos({
      config: { importeNoViene: 0 },
      registros: { [f.yo[3]]: { trayectos: trayectos("tribbu", { vuelta: { nico: "no_viene" } }) } },
    });
    const r = resumenPeriodo(datos, f.yo);
    const pago = r.pagos.find((p) => p.pasajero === "nico" && p.conductor === "yo")!;
    expect(pago.trayectosTribbu).toBe(7);
    expect(pago.trayectosNoViene).toBe(1);
    expect(pago.importeExacto).toBeCloseTo(9.863636, 6);
    expect(pago.importe).toBe(9.86);
    expect(redondearCentimos(7 * redondearCentimos(1.409091))).toBe(9.87); // lo que NO se debe hacer
  });

  it("(21) siempre aparecen los 6 pares pasajero → conductor, aunque valgan 0", () => {
    const r = resumenPeriodo(construirDatos(), []);
    expect(r.pagos).toHaveLength(6);
    expect(r.pagos.map((p) => `${p.pasajero}→${p.conductor}`)).toEqual([
      "david→yo",
      "david→ethan",
      "nico→yo",
      "nico→ethan",
      "carlos→yo",
      "carlos→ethan",
    ]);
    expect(r.pagos.every((p) => p.importe === 0)).toBe(true);
    expect(r.totalGeneral).toBe(0);
    expect(r.totalPorPasajero).toEqual({ david: 0, nico: 0, carlos: 0 });
  });

  it("(22) los totales suman los importes ya redondeados", () => {
    // 7 trayectos tribbu por par → cada importe 9,86 (exacto 9,8636…). Por conductor: 3 × 9,86 = 29,58,
    // aunque la suma exacta (29,5909…) redondeada sería 29,59.
    const f = fechasPorConductor(configPorDefecto(), DESDE, { yo: 4, ethan: 4 });
    const registros: Record<string, Partial<RegistroDia>> = Object.fromEntries(
      f.todas.map((fecha) => [fecha, { trayectos: trayectos("tribbu") }]),
    );
    for (const fecha of [f.yo[3], f.ethan[3]]) {
      registros[fecha] = {
        trayectos: trayectos("tribbu", { vuelta: { david: "no_viene", nico: "no_viene", carlos: "no_viene" } }),
      };
    }
    const r = resumenPeriodo(construirDatos({ config: { importeNoViene: 0 }, registros }), f.todas);
    expect(r.pagos.every((p) => p.importe === 9.86)).toBe(true);
    expect(r.totalPorConductor).toEqual({ yo: 29.58, ethan: 29.58 });
    expect(r.totalPorPasajero).toEqual({ david: 19.72, nico: 19.72, carlos: 19.72 });
    expect(r.totalGeneral).toBe(59.16);
    expect(redondearCentimos(r.pagos.filter((p) => p.conductor === "yo").reduce((s, p) => s + p.importeExacto, 0))).toBe(
      29.59,
    );
  });

  it("ordena las fechas y quita duplicados", () => {
    const r = resumenPeriodo(construirDatos(), ["2026-12-03", "2026-12-01", "2026-12-03"]);
    expect(r.detalleDias.map((d) => d.fecha)).toEqual(["2026-12-01", "2026-12-03"]);
  });

  it("lanza un error si recibe un fin de semana", () => {
    expect(() => resumenPeriodo(construirDatos(), ["2026-12-05"])).toThrow();
  });
});

describe("resumenMes", () => {
  it("mes completo de diciembre de 2026", () => {
    const r = resumenMes(construirDatos(), 2026, 12);
    expect(r.mes).toBe("2026-12");
    expect(r.diasLectivos).toHaveLength(23);
    expect(r.parcial).toBe(false);
    expect(r.cerrado).toBe(false);
  });

  it("(20) con `hasta` es parcial y solo suma hasta esa fecha", () => {
    const datos = construirDatos();
    const r = resumenMes(datos, 2026, 12, { hasta: "2026-12-04" });
    expect(r.parcial).toBe(true);
    expect(r.diasLectivos).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(r).toMatchObject(resumenPeriodo(datos, ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]));
    expect(resumenMes(datos, 2026, 12, { hasta: "2026-12-31" }).parcial).toBe(false);
    expect(resumenMes(datos, 2026, 12, { hasta: "2026-12-30" }).parcial).toBe(true);
  });

  it("cerrado refleja mesesCerrados", () => {
    const datos = construirDatos();
    datos.mesesCerrados = ["2026-12"];
    expect(resumenMes(datos, 2026, 12).cerrado).toBe(true);
    expect(resumenMes(datos, 2027, 1).cerrado).toBe(false);
  });
});

// ── Días debidos ─────────────────────────────────────────────────────────────

describe("saldoDiasDebidos y textoSaldo", () => {
  const lunesYMartes = (n: number) => fechasPorConductor(configPorDefecto(), DESDE, { yo: 0, ethan: n }).ethan;
  const martinConduce = (fechas: string[]) =>
    Object.fromEntries(fechas.map((f) => [f, { conductorReal: "yo" as const }]));

  it("saldo inicial sin registros", () => {
    const saldo = saldoDiasDebidos(construirDatos());
    expect(saldo).toEqual({ deudor: "yo", acreedor: "ethan", dias: 9, movimientos: [] });
    expect(textoSaldo(saldo, personas)).toBe("Martin debe 9 días a Ethan");
  });

  it("(15) Martin conduce un lunes → yo debe 8", () => {
    const saldo = saldoDiasDebidos(construirDatos({ registros: martinConduce(["2026-12-07"]) }));
    expect(saldo).toMatchObject({ deudor: "yo", acreedor: "ethan", dias: 8 });
    expect(saldo.movimientos).toEqual([{ fecha: "2026-12-07", debe: "ethan", a: "yo" }]);
  });

  it("(16) el saldo cambia de signo: 10 días de Ethan conduce Martin → Ethan debe 1 a Martin", () => {
    const saldo = saldoDiasDebidos(construirDatos({ registros: martinConduce(lunesYMartes(10)) }));
    expect(saldo).toMatchObject({ deudor: "ethan", acreedor: "yo", dias: 1 });
    expect(saldo.movimientos).toHaveLength(10);
    expect(textoSaldo(saldo, personas)).toBe("Ethan debe 1 día a Martin");
  });

  it("(17) en paz → dias 0 y «Estáis en paz»", () => {
    const saldo = saldoDiasDebidos(construirDatos({ registros: martinConduce(lunesYMartes(9)) }));
    expect(saldo).toMatchObject({ deudor: null, acreedor: null, dias: 0 });
    expect(textoSaldo(saldo, personas)).toBe("Estáis en paz");
  });

  it("(18) `hasta` ignora los días posteriores; los movimientos de varios meses se acumulan", () => {
    const datos = construirDatos({
      registros: {
        "2026-12-03": { conductorReal: "ethan" }, // yo debe +1
        "2026-12-10": { conductorReal: "ethan" }, // yo debe +1
        "2027-01-07": { conductorReal: "ethan" }, // yo debe +1
        "2027-02-01": { conductorReal: "yo" }, // ethan debe (−1)
      },
    });
    expect(saldoDiasDebidos(datos)).toMatchObject({ deudor: "yo", dias: 11 });
    expect(saldoDiasDebidos(datos).movimientos.map((m) => m.fecha)).toEqual([
      "2026-12-03",
      "2026-12-10",
      "2027-01-07",
      "2027-02-01",
    ]);
    expect(saldoDiasDebidos(datos, "2026-12-10")).toMatchObject({ dias: 11 });
    expect(saldoDiasDebidos(datos, "2026-12-09")).toMatchObject({ dias: 10 });
    expect(saldoDiasDebidos(datos, "2026-12-09").movimientos).toHaveLength(1);
    expect(saldoDiasDebidos(datos, "2027-01-31")).toMatchObject({ dias: 12 });
  });

  it("los días sin_clase no cuentan aunque tengan otro conductor", () => {
    const datos = construirDatos({
      registros: { "2026-12-08": { tipo: "sin_clase", motivo: "Festivo", conductorReal: "yo" } },
    });
    expect(saldoDiasDebidos(datos)).toMatchObject({ dias: 9, movimientos: [] });
  });

  it("textoSaldo en singular y plural", () => {
    expect(textoSaldo({ deudor: "yo", acreedor: "ethan", dias: 1 }, personas)).toBe("Martin debe 1 día a Ethan");
    expect(textoSaldo({ deudor: "ethan", acreedor: "yo", dias: 3 }, personas)).toBe("Ethan debe 3 días a Martin");
  });
});

// ── Fecha de inicio (5.10) ───────────────────────────────────────────────────

describe("fecha de inicio del sistema", () => {
  const anterior = {
    "2026-11-26": { conductorReal: "ethan" as const, trayectos: trayectos("no_viene") }, // jueves de Martin
    "2026-11-30": { conductorReal: "yo" as const, trayectos: trayectos("sin_tribbu") }, // lunes de Ethan
  };

  it("(5) un registro anterior a fechaInicio (con cambio de conductor) no afecta al resumen ni al saldo", () => {
    const datos = construirDatos({ registros: anterior });
    const con = resumenPeriodo(datos, ["2026-11-26", "2026-11-30", "2026-12-01"]);
    const sin = resumenPeriodo(construirDatos(), ["2026-12-01"]);
    expect(con).toEqual(sin);
    expect(con.diasLectivos).toEqual(["2026-12-01"]);
    expect(saldoDiasDebidos(datos)).toEqual({ deudor: "yo", acreedor: "ethan", dias: 9, movimientos: [] });
  });

  it("(7) resumenMes de noviembre de 2026 → sin días lectivos y todo a 0", () => {
    const r = resumenMes(construirDatos({ registros: anterior }), 2026, 11);
    expect(r.diasLectivos).toEqual([]);
    expect(r.diasSinClase).toEqual([]);
    expect(r.detalleDias).toEqual([]);
    expect(r.diasPorConductorPrevisto).toEqual({ yo: 0, ethan: 0 });
    expect(r.pagos).toHaveLength(6);
    expect(r.pagos.every((p) => p.importe === 0)).toBe(true);
    expect(r.totalGeneral).toBe(0);
    expect(r.parcial).toBe(false);
  });

  it("si fechaInicio cae a mitad de mes, solo cuentan los días desde esa fecha", () => {
    const datos = construirDatos({ config: { fechaInicio: "2026-12-14" } });
    const r = resumenMes(datos, 2026, 12);
    expect(r.diasLectivos[0]).toBe("2026-12-14");
    expect(r.diasLectivos).toHaveLength(14);
    expect(resumenMes(datos, 2026, 12, { hasta: "2026-12-10" })).toMatchObject({ diasLectivos: [], parcial: true });
  });
});

// ── Inmutabilidad ────────────────────────────────────────────────────────────

describe("(23) las funciones no modifican los datos de entrada", () => {
  it("datos intactos tras todos los cálculos", () => {
    const f = fechasPorConductor(configPorDefecto(), DESDE, { yo: 5, ethan: 5 });
    const datos = construirDatos({
      registros: {
        ...todosSinTribbu(f.todas.slice(0, 3)),
        [f.ethan[3]]: registro({ conductorReal: "yo", trayectos: { ida: { david: "no_viene" }, vuelta: {} } }),
        "2026-12-08": { tipo: "sin_clase", motivo: "Festivo" },
      },
    });
    const copia = structuredClone(datos);

    conductorPrevisto("2026-12-02", datos.config);
    registroEfectivo(datos, f.ethan[3]);
    resumenDia(datos, f.ethan[3]);
    resumenPeriodo(datos, [...f.todas, "2026-12-08"]);
    resumenMes(datos, 2026, 12, { hasta: "2026-12-15" });
    textoSaldo(saldoDiasDebidos(datos, "2026-12-31"), datos.personas);
    preciosDesdeConfig(datos.config);

    expect(datos).toEqual(copia);
  });
});
