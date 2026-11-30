"use client";

import { useId, useMemo, useState } from "react";

import { Dialogo } from "@/components/Dialogo";
import {
  claseBotonPeligro,
  claseBotonPrimario,
  claseBotonSecundario,
  claseConmutador,
  ESTADOS,
  SIGUIENTE_ESTADO,
} from "@/components/estilos";
import { CONDUCTORES, formatearEuros, registroEfectivo, resumenDia, trayectosPorDefecto } from "@/lib/calculo";
import { fechaLarga, marcaTiempo } from "@/lib/formato";
import type { Datos, EstadoTrayecto, IdConductor, NombreTrayecto, RegistroDia, TipoDia, Trayectos } from "@/lib/tipos";

export interface EdicionDia {
  tipo: TipoDia;
  motivo: string;
  conductorReal: IdConductor;
  trayectos: Trayectos;
}

const SUGERENCIAS_MOTIVO = ["Festivo", "Vacaciones", "Huelga", "Sin clase"];
const MAX_MOTIVO = 60;

interface Props {
  fecha: string;
  datos: Datos;
  usuario: IdConductor;
  cerrado: boolean;
  guardando: boolean;
  /** Error de la última acción sobre este día (el panel sigue abierto para reintentar). */
  error: string | null;
  onGuardar: (edicion: EdicionDia) => void;
  onRestablecer: () => void;
  onCerrar: () => void;
}

/** Registro (con los campos de servicio) que representa una edición; sirve para calcular y para guardar. */
export function registroDesdeEdicion(e: EdicionDia, usuario: IdConductor, actualizado: string): RegistroDia {
  return {
    tipo: e.tipo,
    motivo: e.tipo === "sin_clase" ? e.motivo.trim() : null,
    conductorReal: e.conductorReal,
    trayectos: e.trayectos,
    registradoPor: usuario,
    actualizado,
  };
}

export function PanelDia({ fecha, datos, usuario, cerrado, guardando, error, onGuardar, onRestablecer, onCerrar }: Props) {
  const idMotivo = useId();
  const nombre = (id: string) => datos.personas.find((p) => p.id === id)?.nombre ?? id;
  const registroGuardado = datos.dias[fecha];

  // Estado inicial: el registro efectivo (con los valores por defecto aplicados).
  const [inicial] = useState<EdicionDia>(() => {
    const r = registroEfectivo(datos, fecha);
    return { tipo: r.tipo, motivo: r.motivo ?? "", conductorReal: r.conductorReal, trayectos: r.trayectos };
  });
  const [edicion, setEdicion] = useState<EdicionDia>(inicial);
  const hayCambios = JSON.stringify(edicion) !== JSON.stringify(inicial);
  const soloLectura = cerrado || guardando;

  // Importes sobre el estado EN EDICIÓN, calculados por lib/calculo.ts.
  const resumen = useMemo(
    () =>
      resumenDia(
        { ...datos, dias: { ...datos.dias, [fecha]: registroDesdeEdicion(edicion, usuario, "1970-01-01T00:00:00.000Z") } },
        fecha,
      ),
    [datos, fecha, edicion, usuario],
  );
  const previsto = resumen.conductorPrevisto;
  const motivoValido = edicion.tipo === "lectivo" || edicion.motivo.trim().length > 0;

  function pedirCierre() {
    if (guardando) return;
    if (hayCambios && !cerrado && !window.confirm("Tienes cambios sin guardar. ¿Quieres descartarlos?")) return;
    onCerrar();
  }

  function cambiarTrayecto(id: string, trayecto: NombreTrayecto, estado: EstadoTrayecto) {
    setEdicion((e) => ({ ...e, trayectos: { ...e.trayectos, [trayecto]: { ...e.trayectos[trayecto], [id]: estado } } }));
  }

  /** Cada pasajero vuelve a su estado por defecto (David 🚗, el resto ✅ con los datos iniciales). */
  function valoresPorDefecto() {
    setEdicion((e) => ({ ...e, trayectos: trayectosPorDefecto(datos) }));
  }

  return (
    <Dialogo
      variante="panel"
      titulo={fechaLarga(fecha)}
      subtitulo={
        <>
          Le toca: <strong className="text-zinc-900 dark:text-zinc-100">{nombre(previsto)}</strong>
          {cerrado && <span className="ml-2 rounded bg-zinc-200 px-1.5 py-0.5 text-xs dark:bg-zinc-700">Mes cerrado — solo lectura</span>}
        </>
      }
      onCerrar={pedirCierre}
      pie={
        <div className="space-y-3">
          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          )}
          {!cerrado && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`${claseBotonPrimario} flex-1`}
                disabled={guardando || !motivoValido}
                aria-busy={guardando}
                onClick={() => onGuardar(edicion)}
              >
                {guardando ? "Guardando…" : "Guardar"}
              </button>
              <button type="button" className={claseBotonSecundario} disabled={guardando} onClick={pedirCierre}>
                Cancelar
              </button>
              {registroGuardado && (
                <button
                  type="button"
                  className={claseBotonPeligro}
                  disabled={guardando}
                  onClick={() => {
                    if (window.confirm("¿Restablecer este día? Se borrará su registro y volverá a los valores por defecto.")) {
                      onRestablecer();
                    }
                  }}
                >
                  Restablecer
                </button>
              )}
            </div>
          )}
          {registroGuardado && (
            <p className="text-xs text-zinc-500">
              Registrado por {nombre(registroGuardado.registradoPor)} · {marcaTiempo(registroGuardado.actualizado)}
            </p>
          )}
        </div>
      }
    >
      <fieldset disabled={soloLectura} className="space-y-6">
        {/* Tipo de día */}
        <div>
          <div className="flex gap-2" role="group" aria-label="Tipo de día">
            {(["lectivo", "sin_clase"] as const).map((tipo) => (
              <button
                key={tipo}
                type="button"
                aria-pressed={edicion.tipo === tipo}
                className={claseConmutador(edicion.tipo === tipo)}
                onClick={() => setEdicion((e) => ({ ...e, tipo }))}
              >
                {tipo === "lectivo" ? "Lectivo" : "Sin clase"}
              </button>
            ))}
          </div>
        </div>

        {edicion.tipo === "sin_clase" ? (
          <div>
            <label htmlFor={idMotivo} className="mb-2 block text-sm font-medium">
              Motivo
            </label>
            <input
              id={idMotivo}
              type="text"
              value={edicion.motivo}
              maxLength={MAX_MOTIVO}
              required
              aria-invalid={!motivoValido}
              placeholder="Festivo, vacaciones, huelga…"
              onChange={(ev) => setEdicion((e) => ({ ...e, motivo: ev.target.value }))}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base focus:border-teal-600 focus:outline-2 focus:outline-teal-600 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Sugerencias de motivo">
              {SUGERENCIAS_MOTIVO.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="min-h-9 rounded-full border border-zinc-300 px-3 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  onClick={() => setEdicion((e) => ({ ...e, motivo: s }))}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">Los días sin clase no se cobran.</p>
          </div>
        ) : (
          <>
            {/* Conductor real */}
            <div>
              <h3 className="mb-2 text-sm font-medium">¿Quién ha conducido?</h3>
              <div className="flex gap-2" role="group" aria-label="Conductor real">
                {CONDUCTORES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={edicion.conductorReal === c}
                    className={claseConmutador(edicion.conductorReal === c)}
                    onClick={() => setEdicion((e) => ({ ...e, conductorReal: c }))}
                  >
                    {nombre(c)}
                  </button>
                ))}
              </div>
              {edicion.conductorReal !== previsto && (
                <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  Se apuntará 1 día debido: {nombre(previsto)} deberá 1 día a {nombre(edicion.conductorReal)}
                </p>
              )}
            </div>

            {/* Pasajeros */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Pasajeros</h3>
                <button
                  type="button"
                  className={claseBotonSecundario}
                  onClick={valoresPorDefecto}
                  aria-label={`Valores por defecto: ${resumen.pasajeros
                    .map((p) => `${nombre(p.id)} ${ESTADOS[trayectosPorDefecto(datos).ida[p.id]].largo}`)
                    .join(", ")}`}
                >
                  Valores por defecto
                </button>
              </div>
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {resumen.pasajeros.map((p) => (
                  <li key={p.id} className="py-3">
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{nombre(p.id)}</span>
                      <span className="text-sm tabular-nums text-zinc-600 dark:text-zinc-400">
                        {formatearEuros(p.importe)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      {(["ida", "vuelta"] as const).map((t) => {
                        const estado = p[t];
                        const info = ESTADOS[estado];
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-label={`${t === "ida" ? "Ida" : "Vuelta"} de ${nombre(p.id)}: ${info.largo}. Pulsa para cambiar.`}
                            onClick={() => cambiarTrayecto(p.id, t, SIGUIENTE_ESTADO[estado])}
                            className={`flex min-h-12 min-w-11 flex-1 flex-col items-center justify-center rounded-lg border-2 px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                              estado === "tribbu"
                                ? "border-green-600 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100"
                                : estado === "sin_tribbu"
                                  ? "border-sky-600 bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                                  : "border-red-600 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100"
                            }`}
                          >
                            <span className="text-xs font-medium uppercase tracking-wide opacity-80">
                              {t === "ida" ? "Ida" : "Vuelta"}
                            </span>
                            <span>
                              <span aria-hidden="true">{info.icono}</span> {info.corto}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="min-h-12 shrink-0 rounded-lg border border-zinc-300 px-2 text-xs font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        aria-label={`${nombre(p.id)} no viene hoy (ida y vuelta)`}
                        onClick={() => {
                          cambiarTrayecto(p.id, "ida", "no_viene");
                          cambiarTrayecto(p.id, "vuelta", "no_viene");
                        }}
                      >
                        No viene hoy
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
              <div className="flex items-baseline justify-between">
                <span className="font-medium">Total del día</span>
                <span className="text-lg font-semibold tabular-nums">{formatearEuros(resumen.total)}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Se paga a: {nombre(previsto)}</p>
            </div>
          </>
        )}
      </fieldset>
    </Dialogo>
  );
}
