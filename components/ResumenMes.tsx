"use client";

import { Fragment, useId, useState } from "react";

import { COLOR_CONDUCTOR, ESTADOS } from "@/components/estilos";
import { CONDUCTORES, formatearEuros, resumenMes, saldoDiasDebidos, textoSaldo } from "@/lib/calculo";
import { diasSinRevisar } from "@/lib/calendario";
import { diasLaborablesMes, mesDeFecha, partesMes } from "@/lib/fechas";
import { fechaCorta } from "@/lib/formato";
import type { Datos, IdConductor } from "@/lib/tipos";

interface Props {
  mes: string;
  hoy: string;
  datos: Datos;
  resaltandoSinRevisar: boolean;
  onAlternarSinRevisar: () => void;
}

type Pestaña = "hasta" | "completo";

/** Resumen del mes. Todos los importes y el saldo salen de lib/calculo.ts. */
export function ResumenMes({ mes, hoy, datos, resaltandoSinRevisar, onAlternarSinRevisar }: Props) {
  const id = useId();
  const { año, mes: numeroMes } = partesMes(mes);
  const mesHoy = mesDeFecha(hoy);
  const esActual = mes === mesHoy;
  const terminado = mes < mesHoy;
  const pestañas: Pestaña[] = esActual ? ["hasta", "completo"] : ["completo"];
  const [pestaña, setPestaña] = useState<Pestaña>(pestañas[0]);
  const [desplegado, setDesplegado] = useState<string | null>(null);

  const r = resumenMes(datos, año, numeroMes, pestaña === "hasta" ? { hasta: hoy } : {});
  const saldo = saldoDiasDebidos(datos, hoy);
  const sinRevisar = diasSinRevisar(datos, diasLaborablesMes(año, numeroMes), hoy);
  const nombre = (pid: string) => datos.personas.find((p) => p.id === pid)?.nombre ?? pid;
  const pago = (pasajero: string, conductor: IdConductor) =>
    r.pagos.find((p) => p.pasajero === pasajero && p.conductor === conductor)!;
  const pasajeros = Object.keys(r.totalPorPasajero);

  const etiqueta = (p: Pestaña) => (p === "hasta" ? "Hasta hoy" : "Mes completo");
  const celda = "px-2 py-2 text-right tabular-nums";

  return (
    <section aria-labelledby={`${id}-titulo`} className="space-y-5">
      <h2 id={`${id}-titulo`} className="text-lg font-semibold tracking-tight">
        Resumen del mes
      </h2>

      {sinRevisar.length > 0 && (
        <button
          type="button"
          aria-pressed={resaltandoSinRevisar}
          onClick={onAlternarSinRevisar}
          className="flex w-full items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-sm text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-red-600 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
          <span className="flex-1">
            Hay {sinRevisar.length} {sinRevisar.length === 1 ? "día sin revisar" : "días sin revisar"}
          </span>
          <span className="text-xs underline">{resaltandoSinRevisar ? "Quitar resaltado" : "Resaltar"}</span>
        </button>
      )}

      {/* Pestañas */}
      {pestañas.length > 1 ? (
        <div role="tablist" aria-label="Periodo del resumen" className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
          {pestañas.map((p) => (
            <button
              key={p}
              id={`${id}-tab-${p}`}
              role="tab"
              type="button"
              aria-selected={pestaña === p}
              aria-controls={`${id}-panel`}
              tabIndex={pestaña === p ? 0 : -1}
              onClick={() => setPestaña(p)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  const otra = pestañas.find((x) => x !== p)!;
                  setPestaña(otra);
                  document.getElementById(`${id}-tab-${otra}`)?.focus();
                }
              }}
              className={`min-h-10 flex-1 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-teal-600 ${
                pestaña === p ? "bg-white shadow-sm dark:bg-zinc-900" : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {etiqueta(p)}
              {p === "completo" && <EtiquetaPrevision />}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm font-medium">
          Mes completo{!terminado && <EtiquetaPrevision />}
        </p>
      )}

      <div
        id={`${id}-panel`}
        role={pestañas.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={pestañas.length > 1 ? `${id}-tab-${pestaña}` : undefined}
        className="space-y-5"
      >
        {/* Tabla de pagos */}
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Lo que paga cada pasajero a cada conductor ({etiqueta(pestaña).toLowerCase()})
            </caption>
            <thead className="bg-zinc-50 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-2 py-2 text-left font-medium">
                  Pasajero
                </th>
                {CONDUCTORES.map((c) => (
                  <th key={c} scope="col" className="px-2 py-2 text-right font-medium">
                    Paga a {nombre(c)}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {pasajeros.map((pid) => {
                const abierto = desplegado === pid;
                return (
                  <Fragment key={pid}>
                    <tr>
                      <th scope="row" className="px-2 py-1 text-left font-medium">
                        <button
                          type="button"
                          aria-expanded={abierto}
                          aria-controls={`${id}-desglose-${pid}`}
                          onClick={() => setDesplegado(abierto ? null : pid)}
                          className="flex min-h-10 items-center gap-1 rounded focus-visible:outline-2 focus-visible:outline-teal-600"
                        >
                          <span aria-hidden="true" className={`text-xs transition-transform ${abierto ? "rotate-90" : ""}`}>
                            ▸
                          </span>
                          {nombre(pid)}
                        </button>
                      </th>
                      {CONDUCTORES.map((c) => (
                        <td key={c} className={celda}>
                          {formatearEuros(pago(pid, c).importe)}
                        </td>
                      ))}
                      <td className={`${celda} font-semibold`}>{formatearEuros(r.totalPorPasajero[pid])}</td>
                    </tr>
                    {abierto && (
                      <tr id={`${id}-desglose-${pid}`} className="bg-zinc-50 dark:bg-zinc-900">
                        <td colSpan={4} className="px-3 py-2">
                          <ul className="space-y-1 text-xs">
                            {CONDUCTORES.map((c) => {
                              const p = pago(pid, c);
                              return (
                                <li key={c}>
                                  Con {nombre(c)}: {ESTADOS.tribbu.icono} {p.trayectosTribbu} ·{" "}
                                  {ESTADOS.sin_tribbu.icono} {p.trayectosSinTribbu} · {ESTADOS.no_viene.icono}{" "}
                                  {p.trayectosNoViene}
                                  <span className="sr-only">
                                    {" "}
                                    ({p.trayectosTribbu} con Tribbu, {p.trayectosSinTribbu} sin Tribbu,{" "}
                                    {p.trayectosNoViene} sin venir)
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-zinc-300 font-semibold dark:border-zinc-700">
              <tr>
                <th scope="row" className="px-2 py-2 text-left">
                  Total
                </th>
                {CONDUCTORES.map((c) => (
                  <td key={c} className={celda}>
                    {formatearEuros(r.totalPorConductor[c])}
                  </td>
                ))}
                <td className={celda}>{formatearEuros(r.totalGeneral)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Datos del mes */}
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <Dato titulo="Días lectivos" valor={r.diasLectivos.length} />
          <Dato titulo="Días sin clase" valor={r.diasSinClase.length} />
          {CONDUCTORES.map((c) => (
            <Dato
              key={c}
              titulo={
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${COLOR_CONDUCTOR[c].split(" ")[0]}`} />
                  Días de {nombre(c)}
                </span>
              }
              valor={r.diasPorConductorPrevisto[c]}
            />
          ))}
        </dl>
        {r.diasSinClase.length > 0 && (
          <ul className="space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {r.diasSinClase.map((d) => (
              <li key={d.fecha}>
                {fechaCorta(d.fecha)} — {d.motivo ?? "Sin clase"}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Saldo de días debidos */}
      <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
        <h3 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Días debidos (a hoy)</h3>
        <p className="mt-1 text-base font-semibold">{textoSaldo(saldo, datos.personas)}</p>
        {saldo.movimientos.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer rounded text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-teal-300">
              Ver movimientos ({saldo.movimientos.length})
            </summary>
            <ul className="mt-2 space-y-0.5 text-xs">
              {saldo.movimientos.map((m) => (
                <li key={m.fecha}>
                  {fechaCorta(m.fecha)} {m.fecha.slice(0, 4)} — {nombre(m.debe)} debe 1 día a {nombre(m.a)}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-zinc-500">Se parte del saldo inicial de la configuración.</p>
          </details>
        )}
      </div>
    </section>
  );
}

function EtiquetaPrevision() {
  return (
    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-100">
      Previsión
    </span>
  );
}

function Dato({ titulo, valor }: { titulo: React.ReactNode; valor: number }) {
  return (
    <div className="rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
      <dt className="text-xs text-zinc-600 dark:text-zinc-400">{titulo}</dt>
      <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}
