"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";

import { COLOR_CONDUCTOR } from "@/components/estilos";
import { resumenDia, type ResumenDia } from "@/lib/calculo";
import { construirCuadricula, esSinRevisar } from "@/lib/calendario";
import { mesDeFecha, partesMes, sumarMeses } from "@/lib/fechas";
import { fechaLarga, nombreMes } from "@/lib/formato";
import type { Datos, IdConductor } from "@/lib/tipos";

const COLUMNAS = [
  { corta: "L", larga: "lunes" },
  { corta: "M", larga: "martes" },
  { corta: "X", larga: "miércoles" },
  { corta: "J", larga: "jueves" },
  { corta: "V", larga: "viernes" },
];

interface Props {
  mes: string;
  hoy: string;
  datos: Datos;
  /** Resalta los días sin revisar (desde el aviso del resumen). */
  resaltarSinRevisar: boolean;
  onAbrirDia: (fecha: string) => void;
}

interface InfoCelda {
  dia: ResumenDia;
  sinTribbu: number;
  noViene: number;
  sinRevisar: boolean;
}

export function CalendarioMes({ mes, hoy, datos, resaltarSinRevisar, onAbrirDia }: Props) {
  const { año, mes: numeroMes } = partesMes(mes);
  const semanas = useMemo(() => construirCuadricula(año, numeroMes), [año, numeroMes]);
  // Las celdas de otros meses y los días anteriores a fechaInicio (5.10) se muestran atenuados y no se pulsan.
  const { fechaInicio } = datos.config;
  const filas = useMemo(
    () => semanas.map((semana) => semana.map((c) => ({ ...c, activa: c.delMes && c.fecha >= fechaInicio }))),
    [semanas, fechaInicio],
  );
  const celdas = useMemo(() => filas.flat(), [filas]);
  const mesInicio = mesDeFecha(fechaInicio);
  const hayMesAnterior = mes > mesInicio;
  const mesHoy = mesDeFecha(hoy) > mesInicio ? mesDeFecha(hoy) : mesInicio;
  const nombre = (id: IdConductor) => datos.personas.find((p) => p.id === id)?.nombre ?? id;

  // Toda la información de cada día sale de lib/calculo.ts.
  const info = useMemo(() => {
    const mapa = new Map<string, InfoCelda>();
    for (const c of celdas) {
      if (!c.activa) continue;
      const dia = resumenDia(datos, c.fecha);
      const estados = dia.pasajeros.flatMap((p) => [p.ida, p.vuelta]);
      mapa.set(c.fecha, {
        dia,
        sinTribbu: dia.tipo === "lectivo" ? estados.filter((e) => e === "sin_tribbu").length : 0,
        noViene: dia.tipo === "lectivo" ? estados.filter((e) => e === "no_viene").length : 0,
        sinRevisar: esSinRevisar(datos, c.fecha, hoy),
      });
    }
    return mapa;
  }, [celdas, datos, hoy]);

  // Navegación con teclado (roving tabindex): solo una celda del mes es tabulable a la vez.
  const delMes = celdas.filter((c) => c.activa).map((c) => c.fecha);
  const [foco, setFoco] = useState(() => (delMes.includes(hoy) ? hoy : delMes[0]));
  const botones = useRef(new Map<string, HTMLButtonElement>());

  function mover(fecha: string | undefined) {
    if (!fecha) return;
    setFoco(fecha);
    botones.current.get(fecha)?.focus();
  }

  function alPulsarTecla(e: React.KeyboardEvent, fecha: string) {
    const iMes = delMes.indexOf(fecha);
    const iCelda = celdas.findIndex((c) => c.fecha === fecha);
    const enMes = (i: number) => (celdas[i]?.activa ? celdas[i].fecha : undefined);
    const destinos: Record<string, () => string | undefined> = {
      ArrowRight: () => delMes[iMes + 1],
      ArrowLeft: () => delMes[iMes - 1],
      ArrowDown: () => enMes(iCelda + 5),
      ArrowUp: () => enMes(iCelda - 5),
      Home: () => delMes[0],
      End: () => delMes[delMes.length - 1],
    };
    const destino = destinos[e.key];
    if (!destino) return;
    e.preventDefault();
    mover(destino());
  }

  return (
    <div>
      <nav aria-label="Cambiar de mes" className="mb-3 flex items-center gap-2">
        {hayMesAnterior ? (
          <Link
            href={`/?mes=${sumarMeses(mes, -1)}`}
            aria-label={`Mes anterior: ${nombreMes(sumarMeses(mes, -1))}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-300 text-xl hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            ‹
          </Link>
        ) : (
          <span
            role="link"
            aria-disabled="true"
            aria-label="Mes anterior (no disponible: el sistema empieza este mes)"
            title="El sistema empieza este mes"
            className="flex h-11 w-11 cursor-not-allowed items-center justify-center rounded-lg border border-zinc-200 text-xl text-zinc-300 dark:border-zinc-800 dark:text-zinc-700"
          >
            ‹
          </span>
        )}
        <h1 className="flex-1 text-center text-xl font-semibold tracking-tight sm:text-2xl">{nombreMes(mes)}</h1>
        <Link
          href={`/?mes=${sumarMeses(mes, 1)}`}
          aria-label={`Mes siguiente: ${nombreMes(sumarMeses(mes, 1))}`}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-300 text-xl hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          ›
        </Link>
        <Link
          href={`/?mes=${mesHoy}`}
          aria-current={mes === mesHoy ? "date" : undefined}
          className="flex h-11 items-center rounded-lg border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Hoy
        </Link>
      </nav>

      <div role="grid" aria-label={`Calendario de ${nombreMes(mes)}`} className="space-y-1.5 sm:space-y-2">
        <div role="row" className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {COLUMNAS.map((c) => (
            <div key={c.corta} role="columnheader" className="text-center text-xs font-semibold text-zinc-500">
              <abbr title={c.larga} className="no-underline">
                {c.corta}
              </abbr>
            </div>
          ))}
        </div>

        {filas.map((semana) => (
          <div key={semana[0].fecha} role="row" className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {semana.map((celda) => {
              const numero = Number(celda.fecha.slice(8));
              if (!celda.activa) {
                return (
                  <div
                    key={celda.fecha}
                    role="gridcell"
                    aria-disabled="true"
                    className="flex min-h-[4.5rem] items-start rounded-lg p-1.5 text-sm text-zinc-300 sm:min-h-24 dark:text-zinc-700"
                  >
                    <span aria-label={fechaLarga(celda.fecha)}>{numero}</span>
                  </div>
                );
              }
              const { dia, sinTribbu, noViene, sinRevisar } = info.get(celda.fecha)!;
              const sinClase = dia.tipo === "sin_clase";
              const esHoy = celda.fecha === hoy;
              const futuro = celda.fecha > hoy;
              const resaltado = resaltarSinRevisar && sinRevisar;

              const etiqueta = [
                fechaLarga(celda.fecha),
                esHoy ? "hoy" : null,
                sinClase ? `sin clase: ${dia.motivo ?? ""}` : `le toca a ${nombre(dia.conductorPrevisto)}`,
                dia.cambioConductor ? `conduce ${nombre(dia.conductorReal)}` : null,
                sinTribbu ? `${sinTribbu} ${sinTribbu === 1 ? "trayecto" : "trayectos"} sin Tribbu` : null,
                noViene ? `${noViene} ${noViene === 1 ? "trayecto" : "trayectos"} sin venir` : null,
                sinRevisar ? "sin revisar" : null,
              ]
                .filter(Boolean)
                .join(", ");

              return (
                <div key={celda.fecha} role="gridcell" className="min-w-0">
                  <button
                    ref={(el) => {
                      if (el) botones.current.set(celda.fecha, el);
                      else botones.current.delete(celda.fecha);
                    }}
                    type="button"
                    tabIndex={celda.fecha === foco ? 0 : -1}
                    aria-label={etiqueta}
                    onClick={() => {
                      setFoco(celda.fecha);
                      onAbrirDia(celda.fecha);
                    }}
                    onKeyDown={(e) => alPulsarTecla(e, celda.fecha)}
                    className={`relative flex h-full min-h-[4.5rem] w-full flex-col gap-1 overflow-hidden rounded-lg border p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:min-h-24 sm:p-2 ${
                      sinClase
                        ? "border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400"
                        : "border-zinc-200 bg-white hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900"
                    } ${esHoy ? "ring-2 ring-teal-600 ring-offset-1 dark:ring-offset-zinc-950" : ""} ${
                      resaltado ? "ring-2 ring-red-500 ring-offset-1" : ""
                    } ${futuro ? "opacity-75" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-1" aria-hidden="true">
                      <span className={`text-sm font-semibold ${esHoy ? "text-teal-800 dark:text-teal-300" : ""}`}>
                        {numero}
                      </span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold sm:h-6 sm:w-6 sm:text-xs ${
                          COLOR_CONDUCTOR[dia.conductorPrevisto]
                        } ${sinClase ? "opacity-40" : ""}`}
                      >
                        {nombre(dia.conductorPrevisto).charAt(0)}
                      </span>
                    </span>
                    {sinClase ? (
                      <span aria-hidden="true" className="truncate text-[11px] leading-tight sm:text-xs">
                        {dia.motivo}
                      </span>
                    ) : (
                      <span aria-hidden="true" className="flex flex-wrap gap-x-1 text-[11px] leading-tight sm:text-xs">
                        {dia.cambioConductor && <span title="Cambio de conductor">⇄</span>}
                        {sinTribbu > 0 && <span>🚗{sinTribbu}</span>}
                        {noViene > 0 && <span>❌{noViene}</span>}
                      </span>
                    )}
                    {sinRevisar && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 bottom-1 h-2 w-2 rounded-full bg-red-600 sm:h-2.5 sm:w-2.5"
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <Leyenda nombreYo={nombre("yo")} nombreEthan={nombre("ethan")} />
    </div>
  );
}

function Leyenda({ nombreYo, nombreEthan }: { nombreYo: string; nombreEthan: string }) {
  const elemento = "flex items-center gap-1.5";
  return (
    <ul aria-label="Leyenda" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
      <li className={elemento}>
        <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${COLOR_CONDUCTOR.yo}`}>
          {nombreYo.charAt(0)}
        </span>
        Le toca a {nombreYo}
      </li>
      <li className={elemento}>
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${COLOR_CONDUCTOR.ethan}`}
        >
          {nombreEthan.charAt(0)}
        </span>
        Le toca a {nombreEthan}
      </li>
      <li className={elemento}>⇄ Conduce el otro</li>
      <li className={elemento}>🚗 Sin Tribbu</li>
      <li className={elemento}>❌ No viene</li>
      <li className={elemento}>
        <span className="h-4 w-5 rounded border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800" />
        Sin clase
      </li>
      <li className={elemento}>
        <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
        Sin revisar
      </li>
    </ul>
  );
}
