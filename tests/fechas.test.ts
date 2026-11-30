import { afterEach, describe, expect, it } from "vitest";

import {
  diaSemana,
  diasLaborablesMes,
  esFechaValida,
  esLaborable,
  hoyMadrid,
  lunesDeLaSemana,
  mesDeFecha,
  semanasEntre,
  sumarDias,
} from "@/lib/fechas";

describe("fechas", () => {
  it("diaSemana va de 1 (lunes) a 7 (domingo)", () => {
    expect(diaSemana("2026-11-30")).toBe(1);
    expect(diaSemana("2026-12-02")).toBe(3);
    expect(diaSemana("2026-12-05")).toBe(6);
    expect(diaSemana("2026-12-06")).toBe(7);
    expect(diaSemana("1970-01-01")).toBe(4);
    expect(diaSemana("1969-12-28")).toBe(7);
  });

  it("esLaborable", () => {
    expect(esLaborable("2026-12-04")).toBe(true);
    expect(esLaborable("2026-12-05")).toBe(false);
    expect(esLaborable("2026-12-06")).toBe(false);
  });

  it("lunesDeLaSemana", () => {
    expect(lunesDeLaSemana("2026-11-30")).toBe("2026-11-30");
    expect(lunesDeLaSemana("2026-12-06")).toBe("2026-11-30");
    expect(lunesDeLaSemana("2027-01-01")).toBe("2026-12-28");
  });

  it("semanasEntre (también negativo)", () => {
    expect(semanasEntre("2026-11-30", "2026-11-30")).toBe(0);
    expect(semanasEntre("2026-11-30", "2026-12-14")).toBe(2);
    expect(semanasEntre("2026-11-30", "2026-11-16")).toBe(-2);
    // Atraviesa el cambio de hora de marzo sin desajustes.
    expect(semanasEntre("2026-03-23", "2026-03-30")).toBe(1);
  });

  it("diasLaborablesMes(2026, 12) → 23 fechas del 1 al 31, sin fines de semana", () => {
    const dias = diasLaborablesMes(2026, 12);
    expect(dias).toHaveLength(23);
    expect(dias[0]).toBe("2026-12-01");
    expect(dias.at(-1)).toBe("2026-12-31");
    expect(dias.every(esLaborable)).toBe(true);
    expect([...dias].sort()).toEqual(dias);
  });

  it("diasLaborablesMes con febrero bisiesto y no bisiesto", () => {
    expect(diasLaborablesMes(2028, 2).at(-1)).toBe("2028-02-29");
    expect(diasLaborablesMes(2027, 2).at(-1)).toBe("2027-02-26");
  });

  it("mesDeFecha y validación", () => {
    expect(mesDeFecha("2026-12-31")).toBe("2026-12");
    expect(esFechaValida("2026-02-30")).toBe(false);
    expect(() => diaSemana("2026-2-3")).toThrow();
    expect(() => diasLaborablesMes(2026, 13)).toThrow();
  });

  it("sumarDias cruza meses y años", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("hoyMadrid cerca de medianoche y de los cambios de hora", () => {
    expect(hoyMadrid(new Date("2026-12-31T22:59:00Z"))).toBe("2026-12-31"); // 23:59 en Madrid
    expect(hoyMadrid(new Date("2026-12-31T23:00:00Z"))).toBe("2027-01-01"); // 00:00 en Madrid
    expect(hoyMadrid(new Date("2026-03-28T23:30:00Z"))).toBe("2026-03-29"); // noche del cambio a verano
    expect(hoyMadrid(new Date("2026-07-15T21:59:00Z"))).toBe("2026-07-15"); // 23:59 CEST
    expect(hoyMadrid(new Date("2026-07-15T22:00:00Z"))).toBe("2026-07-16"); // 00:00 CEST
    expect(hoyMadrid(new Date("2026-10-24T22:30:00Z"))).toBe("2026-10-25"); // noche del cambio a invierno
  });
});

describe("independencia de la zona horaria del proceso", () => {
  const tzOriginal = process.env.TZ;
  afterEach(() => {
    process.env.TZ = tzOriginal;
  });

  function bateria() {
    const fechas = ["2026-03-29", "2026-03-30", "2026-10-25", "2026-10-26", "2026-12-31", "2027-01-01"];
    return {
      dias: fechas.map((f) => [diaSemana(f), esLaborable(f), lunesDeLaSemana(f), sumarDias(f, 1), mesDeFecha(f)]),
      semanas: semanasEntre("2026-03-23", "2026-11-02"),
      marzo: diasLaborablesMes(2026, 3),
      octubre: diasLaborablesMes(2026, 10),
      hoy: [
        hoyMadrid(new Date("2026-03-28T23:30:00Z")),
        hoyMadrid(new Date("2026-10-24T22:30:00Z")),
        hoyMadrid(new Date("2026-12-31T23:00:00Z")),
      ],
    };
  }

  it("da el mismo resultado con TZ=UTC, Europe/Madrid y zonas extremas", () => {
    process.env.TZ = "UTC";
    const offsetUtc = new Date(2026, 0, 1).getTimezoneOffset();
    const referencia = bateria();

    for (const tz of ["Europe/Madrid", "Pacific/Kiritimati", "America/Los_Angeles"]) {
      process.env.TZ = tz;
      // Comprueba que el cambio de TZ tiene efecto real en este proceso (si no, el test no demostraría nada).
      expect(new Date(2026, 0, 1).getTimezoneOffset()).not.toBe(offsetUtc);
      expect(bateria()).toEqual(referencia);
    }
  });
});
