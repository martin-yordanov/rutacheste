import { diaSemana, diasLaborablesMes, esLaborable, lunesDeLaSemana, semanasEntre } from "@/lib/fechas";
import type {
  Config,
  Datos,
  EstadosTrayecto,
  EstadoPorDefecto,
  EstadoTrayecto,
  IdConductor,
  IdPasajero,
  NombreTrayecto,
  Persona,
  TipoDia,
} from "@/lib/tipos";

/**
 * Lógica de negocio PURA (sección 5 de CLAUDE.md).
 * - Sin E/S, sin Date.now(), sin modificar los argumentos.
 * - No importa nada de servidor: se puede usar también en el cliente.
 * - Importes con precisión completa; solo se redondea el total mensual de cada par pasajero→conductor (5.7).
 */

export const CONDUCTORES = ["yo", "ethan"] as const satisfies readonly IdConductor[];
const TRAYECTOS = ["ida", "vuelta"] as const satisfies readonly NombreTrayecto[];

const otroConductor = (c: IdConductor): IdConductor => (c === "yo" ? "ethan" : "yo");

/** Ids de los pasajeros, en el orden de `personas`. */
export function idsPasajeros(datos: Pick<Datos, "personas">): IdPasajero[] {
  return datos.personas.filter((p) => !p.conductor).map((p) => p.id);
}

/** Estado por defecto de un pasajero (5.4): el de su ficha o, si no tiene, "tribbu". */
export function estadoPorDefecto(datos: Pick<Datos, "personas">, id: IdPasajero): EstadoPorDefecto {
  return datos.personas.find((p) => p.id === id)?.estadoPorDefecto ?? "tribbu";
}

/** Ida y vuelta con cada pasajero en su estado por defecto. */
export function trayectosPorDefecto(datos: Pick<Datos, "personas">): Record<NombreTrayecto, EstadosTrayecto> {
  const estados = Object.fromEntries(idsPasajeros(datos).map((id) => [id, estadoPorDefecto(datos, id)]));
  return { ida: { ...estados }, vuelta: { ...estados } };
}

/** true si la fecha es anterior al inicio del sistema (5.10): no cuenta para nada. */
export function esAnteriorAlInicio(fecha: string, config: Pick<Config, "fechaInicio">): boolean {
  return fecha < config.fechaInicio;
}

// ── Precios ──────────────────────────────────────────────────────────────────

export interface Precios {
  /** t = (precioMensualPorConductor × 2) / diasReferencia */
  tarifaDiaria: number;
  /** p = t / 2 */
  precioTrayecto: number;
  /** d = kmPorTrayecto × bonoTribbuPorKm */
  descuentoTribbu: number;
  /** max(0, p − d) */
  importeTribbu: number;
  /** p */
  importeSinTribbu: number;
  /** importe fijo (sin descuento Tribbu) */
  importeNoViene: number;
}

/** Precios por trayecto según las secciones 5.3 y 5.4, con precisión completa. */
export function preciosDesdeConfig(config: Config): Precios {
  const tarifaDiaria = (config.precioMensualPorConductor * 2) / config.diasReferencia;
  const precioTrayecto = tarifaDiaria / 2;
  const descuentoTribbu = config.kmPorTrayecto * config.bonoTribbuPorKm;
  return {
    tarifaDiaria,
    precioTrayecto,
    descuentoTribbu,
    importeTribbu: Math.max(0, precioTrayecto - descuentoTribbu),
    importeSinTribbu: precioTrayecto,
    importeNoViene: config.importeNoViene,
  };
}

/** Importe exacto (sin redondear) de un trayecto según su estado (regla 5.4). */
export function importeTrayecto(estado: EstadoTrayecto, precios: Precios): number {
  switch (estado) {
    case "tribbu":
      return precios.importeTribbu;
    case "sin_tribbu":
      return precios.importeSinTribbu;
    case "no_viene":
      return precios.importeNoViene; // el descuento Tribbu nunca se aplica aquí
  }
}

/** Redondea a céntimos. toFixed(6) elimina el ruido de coma flotante (p. ej. 7499,9999999 → 7500). */
export function redondearCentimos(n: number): number {
  return Math.round(Number((n * 100).toFixed(6))) / 100;
}

/** Suma importes YA redondeados trabajando en céntimos enteros (sin acumular error). */
function sumarRedondeados(importes: number[]): number {
  return importes.reduce((suma, i) => suma + Math.round(i * 100), 0) / 100;
}

// ── Calendario ───────────────────────────────────────────────────────────────

/** Conductor previsto de un día laborable (regla 5.1). Lanza un error si la fecha no es laborable. */
export function conductorPrevisto(fecha: string, config: Config): IdConductor {
  if (!esLaborable(fecha)) {
    throw new Error(`${fecha} no es un día laborable (los sábados y domingos no existen en el sistema)`);
  }
  switch (diaSemana(fecha)) {
    case 1:
    case 2:
      return "ethan";
    case 4:
    case 5:
      return "yo";
    default: {
      // Miércoles: alterna cada semana natural respecto a la semana ancla (también hacia atrás).
      const { fechaLunes, conductor } = config.anclaMiercoles;
      const semanas = semanasEntre(fechaLunes, lunesDeLaSemana(fecha));
      return Math.abs(semanas) % 2 === 0 ? conductor : otroConductor(conductor);
    }
  }
}

// ── Días ─────────────────────────────────────────────────────────────────────

export interface RegistroEfectivo {
  fecha: string;
  tipo: TipoDia;
  motivo: string | null;
  conductorPrevisto: IdConductor;
  conductorReal: IdConductor;
  /** Todos los pasajeros actuales en ida y vuelta, con su estado por defecto donde no hay dato. */
  trayectos: Record<NombreTrayecto, EstadosTrayecto>;
  /** true si el día existía en data.json. */
  registrado: boolean;
}

/** Registro del día con los valores por defecto aplicados (sección 6 de CLAUDE.md). */
export function registroEfectivo(datos: Datos, fecha: string): RegistroEfectivo {
  const previsto = conductorPrevisto(fecha, datos.config);
  const registro = datos.dias[fecha];
  const porDefecto = trayectosPorDefecto(datos);

  const trayectos = Object.fromEntries(
    TRAYECTOS.map((t) => [
      t,
      Object.fromEntries(Object.entries(porDefecto[t]).map(([id, e]) => [id, registro?.trayectos?.[t]?.[id] ?? e])),
    ]),
  ) as Record<NombreTrayecto, EstadosTrayecto>;

  return {
    fecha,
    tipo: registro?.tipo ?? "lectivo",
    motivo: registro?.motivo ?? null,
    conductorPrevisto: previsto,
    conductorReal: registro?.conductorReal ?? previsto,
    trayectos,
    registrado: registro !== undefined,
  };
}

export interface PasajeroDia {
  id: IdPasajero;
  ida: EstadoTrayecto;
  vuelta: EstadoTrayecto;
  /** Importe exacto del día (ida + vuelta), sin redondear. 0 si el día es "sin_clase". */
  importe: number;
}

export interface ResumenDia {
  fecha: string;
  tipo: TipoDia;
  motivo: string | null;
  conductorPrevisto: IdConductor;
  conductorReal: IdConductor;
  /** Solo en días lectivos: conduce alguien distinto del previsto (genera un día debido). */
  cambioConductor: boolean;
  pasajeros: PasajeroDia[];
  /** Suma exacta del día, sin redondear. Todo va al conductor previsto. */
  total: number;
}

function resumenDiaConPrecios(datos: Datos, fecha: string, precios: Precios): ResumenDia {
  const r = registroEfectivo(datos, fecha);
  const lectivo = r.tipo === "lectivo";
  const pasajeros = idsPasajeros(datos).map((id) => {
    const ida = r.trayectos.ida[id];
    const vuelta = r.trayectos.vuelta[id];
    const importe = lectivo ? importeTrayecto(ida, precios) + importeTrayecto(vuelta, precios) : 0;
    return { id, ida, vuelta, importe };
  });
  return {
    fecha,
    tipo: r.tipo,
    motivo: r.motivo,
    conductorPrevisto: r.conductorPrevisto,
    conductorReal: r.conductorReal,
    cambioConductor: lectivo && r.conductorReal !== r.conductorPrevisto,
    pasajeros,
    total: pasajeros.reduce((suma, p) => suma + p.importe, 0),
  };
}

/** Resumen de un día con importes exactos (sin redondear). */
export function resumenDia(datos: Datos, fecha: string): ResumenDia {
  return resumenDiaConPrecios(datos, fecha, preciosDesdeConfig(datos.config));
}

// ── Periodos ─────────────────────────────────────────────────────────────────

export interface Pago {
  pasajero: IdPasajero;
  conductor: IdConductor;
  trayectosTribbu: number;
  trayectosSinTribbu: number;
  trayectosNoViene: number;
  /** Suma con precisión completa. */
  importeExacto: number;
  /** importeExacto redondeado a céntimos (regla 5.7). */
  importe: number;
}

export interface ResumenPeriodo {
  precios: Precios;
  /** Fechas de los días lectivos del periodo, en orden. */
  diasLectivos: string[];
  diasSinClase: { fecha: string; motivo: string | null }[];
  /** Nº de días LECTIVOS de cada conductor previsto. */
  diasPorConductorPrevisto: Record<IdConductor, number>;
  /** Un elemento por cada par pasajero → conductor (siempre todos, aunque valgan 0). */
  pagos: Pago[];
  /** Suma de los `importe` ya redondeados. */
  totalPorConductor: Record<IdConductor, number>;
  /** Suma de los `importe` ya redondeados. */
  totalPorPasajero: Record<IdPasajero, number>;
  totalGeneral: number;
  detalleDias: ResumenDia[];
}

const CAMPO_CONTADOR: Record<EstadoTrayecto, "trayectosTribbu" | "trayectosSinTribbu" | "trayectosNoViene"> = {
  tribbu: "trayectosTribbu",
  sin_tribbu: "trayectosSinTribbu",
  no_viene: "trayectosNoViene",
};

/**
 * Núcleo del cálculo sobre una lista de fechas laborables (se ordenan y se quitan duplicados).
 * Las fechas anteriores a config.fechaInicio se ignoran (5.10).
 * El dinero de cada día va siempre al conductor PREVISTO (regla 5.5).
 */
export function resumenPeriodo(datos: Datos, fechas: readonly string[]): ResumenPeriodo {
  const precios = preciosDesdeConfig(datos.config);
  const pasajeros = idsPasajeros(datos);
  const fechasOrdenadas = [...new Set(fechas)].filter((f) => !esAnteriorAlInicio(f, datos.config)).sort();

  const pagos: Pago[] = pasajeros.flatMap((pasajero) =>
    CONDUCTORES.map((conductor) => ({
      pasajero,
      conductor,
      trayectosTribbu: 0,
      trayectosSinTribbu: 0,
      trayectosNoViene: 0,
      importeExacto: 0,
      importe: 0,
    })),
  );
  const pagoDe = (pasajero: IdPasajero, conductor: IdConductor) =>
    pagos.find((p) => p.pasajero === pasajero && p.conductor === conductor)!;

  const diasLectivos: string[] = [];
  const diasSinClase: { fecha: string; motivo: string | null }[] = [];
  const diasPorConductorPrevisto: Record<IdConductor, number> = { yo: 0, ethan: 0 };
  const detalleDias: ResumenDia[] = [];

  for (const fecha of fechasOrdenadas) {
    const dia = resumenDiaConPrecios(datos, fecha, precios);
    detalleDias.push(dia);
    if (dia.tipo === "sin_clase") {
      diasSinClase.push({ fecha, motivo: dia.motivo });
      continue;
    }
    diasLectivos.push(fecha);
    diasPorConductorPrevisto[dia.conductorPrevisto]++;
    for (const p of dia.pasajeros) {
      const pago = pagoDe(p.id, dia.conductorPrevisto);
      for (const estado of [p.ida, p.vuelta]) {
        pago[CAMPO_CONTADOR[estado]]++;
        pago.importeExacto += importeTrayecto(estado, precios);
      }
    }
  }

  for (const pago of pagos) pago.importe = redondearCentimos(pago.importeExacto);

  const totalPorConductor = Object.fromEntries(
    CONDUCTORES.map((c) => [c, sumarRedondeados(pagos.filter((p) => p.conductor === c).map((p) => p.importe))]),
  ) as Record<IdConductor, number>;
  const totalPorPasajero = Object.fromEntries(
    pasajeros.map((id) => [id, sumarRedondeados(pagos.filter((p) => p.pasajero === id).map((p) => p.importe))]),
  );

  return {
    precios,
    diasLectivos,
    diasSinClase,
    diasPorConductorPrevisto,
    pagos,
    totalPorConductor,
    totalPorPasajero,
    totalGeneral: sumarRedondeados(pagos.map((p) => p.importe)),
    detalleDias,
  };
}

export interface ResumenMes extends ResumenPeriodo {
  mes: string;
  cerrado: boolean;
  /** true si se usó `hasta` y quedan días laborables del mes después de esa fecha. */
  parcial: boolean;
}

/** Resumen de un mes (mes de 1 a 12), opcionalmente solo hasta una fecha (incluida). */
export function resumenMes(datos: Datos, año: number, mes: number, opciones: { hasta?: string } = {}): ResumenMes {
  // Los días anteriores al inicio del sistema no existen a efectos de cálculo (5.10).
  const todas = diasLaborablesMes(año, mes).filter((f) => !esAnteriorAlInicio(f, datos.config));
  const { hasta } = opciones;
  const fechas = hasta ? todas.filter((f) => f <= hasta) : todas;
  const clave = `${año}-${String(mes).padStart(2, "0")}`;
  return {
    ...resumenPeriodo(datos, fechas),
    mes: clave,
    cerrado: datos.mesesCerrados.includes(clave),
    parcial: fechas.length < todas.length,
  };
}

// ── Días debidos ─────────────────────────────────────────────────────────────

export interface MovimientoDias {
  fecha: string;
  /** Conductor previsto (que no condujo) */
  debe: IdConductor;
  /** Conductor real */
  a: IdConductor;
}

export type SaldoDias = (
  | { deudor: IdConductor; acreedor: IdConductor; dias: number }
  | { deudor: null; acreedor: null; dias: 0 }
) & { movimientos: MovimientoDias[] };

/**
 * Saldo neto de días debidos (regla 5.6): parte de config.saldoInicialDias (el saldo a fechaInicio) y suma
 * 1 día que el previsto debe al real por cada día LECTIVO registrado (desde fechaInicio y hasta `hasta`
 * incluido) en el que condujo otro. Los días "sin_clase" no cuentan. No afecta al dinero.
 */
export function saldoDiasDebidos(datos: Datos, hasta?: string): SaldoDias {
  // Saldo con signo: positivo = "yo" debe días a "ethan".
  const inicial = datos.config.saldoInicialDias;
  let neto = inicial.deudor === "yo" ? inicial.dias : -inicial.dias;
  const movimientos: MovimientoDias[] = [];

  for (const fecha of Object.keys(datos.dias).sort()) {
    if (hasta && fecha > hasta) break;
    if (esAnteriorAlInicio(fecha, datos.config)) continue;
    const registro = datos.dias[fecha];
    if (registro.tipo !== "lectivo" || !registro.conductorReal) continue;
    const previsto = conductorPrevisto(fecha, datos.config);
    if (registro.conductorReal === previsto) continue;
    movimientos.push({ fecha, debe: previsto, a: registro.conductorReal });
    neto += previsto === "yo" ? 1 : -1;
  }

  if (neto === 0) return { deudor: null, acreedor: null, dias: 0, movimientos };
  return neto > 0
    ? { deudor: "yo", acreedor: "ethan", dias: neto, movimientos }
    : { deudor: "ethan", acreedor: "yo", dias: -neto, movimientos };
}

/** "Martin debe 9 días a Ethan", "Ethan debe 1 día a Martin" o "Estáis en paz". */
export function textoSaldo(
  saldo: Pick<SaldoDias, "deudor" | "acreedor" | "dias">,
  personas: readonly Persona[],
): string {
  if (saldo.dias === 0 || !saldo.deudor || !saldo.acreedor) return "Estáis en paz";
  const nombre = (id: IdConductor) => personas.find((p) => p.id === id)?.nombre ?? id;
  return `${nombre(saldo.deudor)} debe ${saldo.dias} ${saldo.dias === 1 ? "día" : "días"} a ${nombre(saldo.acreedor)}`;
}

// ── Formato ──────────────────────────────────────────────────────────────────

const formatoEuros = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatoEurosEntero = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Formatea un importe en euros con formato es-ES: 3.409091 → "3,41 €".
 * Con `sinDecimalesSiEntero`, 75 → "75 €" (útil en fórmulas explicativas).
 * El separador entre número y símbolo es un espacio normal.
 */
export function formatearEuros(n: number, opciones: { sinDecimalesSiEntero?: boolean } = {}): string {
  const formato = opciones.sinDecimalesSiEntero && Number.isInteger(n) ? formatoEurosEntero : formatoEuros;
  // Intl usa espacio de no separación (U+00A0); se normaliza a espacio normal. "−0,00 €" → "0,00 €".
  return formato.format(Object.is(n, -0) ? 0 : n).replace(/ /g, " ");
}
