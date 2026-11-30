"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Dialogo } from "@/components/Dialogo";
import { claseBotonPrimario, claseBotonSecundario } from "@/components/estilos";
import { esFechaValida, laborablesEntre, mesDeFecha } from "@/lib/fechas";
// Solo el tipo: date-holidays no llega al cliente (la lista se calcula en el servidor).
import type { Festivo } from "@/lib/festivos";
import { fechaCorta } from "@/lib/formato";
import type { Datos } from "@/lib/tipos";

const MAX_DIAS_RANGO = 31;
const SUGERENCIAS_PERIODO = ["Vacaciones de Navidad", "Vacaciones de Pascua", "Puente", "Huelga"];

interface Props {
  mes: string;
  datos: Datos;
  festivos: Festivo[];
  deshabilitado: boolean;
  ocupado: boolean;
  onPrecargarFestivos: (pendientes: Festivo[]) => Promise<boolean>;
  onMarcarPeriodo: (desde: string, hasta: string, motivo: string) => Promise<boolean>;
}

/** Menú "Herramientas" del mes. */
export function HerramientasMes({ mes, datos, festivos, deshabilitado, ocupado, onPrecargarFestivos, onMarcarPeriodo }: Props) {
  const idMenu = useId();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [dialogo, setDialogo] = useState<"festivos" | "periodo" | null>(null);
  const contenedor = useRef<HTMLDivElement>(null);

  // Cierra el menú al pulsar fuera o con Escape.
  useEffect(() => {
    if (!menuAbierto) return;
    const fuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setMenuAbierto(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAbierto(false);
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [menuAbierto]);

  function abrir(cual: "festivos" | "periodo") {
    setMenuAbierto(false);
    setDialogo(cual);
  }

  const opcion =
    "block w-full px-4 py-3 text-left text-sm hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:outline-none dark:hover:bg-zinc-800 dark:focus-visible:bg-zinc-800";

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        className={claseBotonSecundario}
        aria-expanded={menuAbierto}
        aria-controls={idMenu}
        disabled={deshabilitado}
        title={deshabilitado ? "El mes está cerrado" : undefined}
        onClick={() => setMenuAbierto((a) => !a)}
      >
        Herramientas <span aria-hidden="true" className="ml-1">▾</span>
      </button>
      {menuAbierto && (
        <div
          id={idMenu}
          className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          <button type="button" className={opcion} onClick={() => abrir("festivos")}>
            Precargar festivos del mes
          </button>
          <button type="button" className={opcion} onClick={() => abrir("periodo")}>
            Marcar periodo sin clase
          </button>
        </div>
      )}

      {dialogo === "festivos" && (
        <DialogoFestivos
          datos={datos}
          festivos={festivos}
          ocupado={ocupado}
          onConfirmar={async (pendientes) => {
            if (await onPrecargarFestivos(pendientes)) setDialogo(null);
          }}
          onCerrar={() => setDialogo(null)}
        />
      )}
      {dialogo === "periodo" && (
        <DialogoPeriodo
          mes={mes}
          datos={datos}
          ocupado={ocupado}
          onConfirmar={async (desde, hasta, motivo) => {
            if (await onMarcarPeriodo(desde, hasta, motivo)) setDialogo(null);
          }}
          onCerrar={() => setDialogo(null)}
        />
      )}
    </div>
  );
}

function DialogoFestivos({
  datos,
  festivos,
  ocupado,
  onConfirmar,
  onCerrar,
}: {
  datos: Datos;
  festivos: Festivo[];
  ocupado: boolean;
  onConfirmar: (pendientes: Festivo[]) => void;
  onCerrar: () => void;
}) {
  const pendientes = festivos.filter((f) => datos.dias[f.fecha] === undefined);
  const yaRegistrados = festivos.filter((f) => datos.dias[f.fecha] !== undefined);

  return (
    <Dialogo
      titulo="Precargar festivos del mes"
      onCerrar={ocupado ? undefined : onCerrar}
      pie={
        <div className="flex gap-2">
          <button
            type="button"
            className={`${claseBotonPrimario} flex-1`}
            disabled={ocupado || pendientes.length === 0}
            aria-busy={ocupado}
            onClick={() => onConfirmar(pendientes)}
          >
            {ocupado
              ? "Guardando…"
              : pendientes.length === 1
                ? "Marcar 1 festivo"
                : `Marcar ${pendientes.length} festivos`}
          </button>
          <button type="button" className={claseBotonSecundario} disabled={ocupado} onClick={onCerrar}>
            Cancelar
          </button>
        </div>
      }
    >
      {festivos.length === 0 ? (
        <p className="text-sm">No hay festivos oficiales en días laborables este mes.</p>
      ) : (
        <div className="space-y-4 text-sm">
          {pendientes.length > 0 ? (
            <div>
              <p className="mb-2">Se marcarán como «sin clase»:</p>
              <ul className="space-y-1">
                {pendientes.map((f) => (
                  <li key={f.fecha}>
                    <strong>{fechaCorta(f.fecha)}</strong> — {f.nombre}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p>Todos los festivos del mes ya tienen registro; no hay nada que marcar.</p>
          )}
          {yaRegistrados.length > 0 && (
            <div className="text-zinc-600 dark:text-zinc-400">
              <p className="mb-1">Ya registrados (no se tocarán):</p>
              <ul className="space-y-1">
                {yaRegistrados.map((f) => (
                  <li key={f.fecha}>
                    {fechaCorta(f.fecha)} — {f.nombre}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <p className="mt-4 text-xs text-zinc-500">
        Fuente: festivos oficiales de España y la Comunitat Valenciana. Los festivos locales de Cheste y algún
        autonómico (como el 9 d&apos;Octubre) pueden faltar: márcalos a mano.
      </p>
    </Dialogo>
  );
}

function DialogoPeriodo({
  mes,
  datos,
  ocupado,
  onConfirmar,
  onCerrar,
}: {
  mes: string;
  datos: Datos;
  ocupado: boolean;
  onConfirmar: (desde: string, hasta: string, motivo: string) => void;
  onCerrar: () => void;
}) {
  const id = useId();
  const [desde, setDesde] = useState(`${mes}-01`);
  const [hasta, setHasta] = useState(`${mes}-01`);
  const [motivo, setMotivo] = useState("");

  const fechasValidas = esFechaValida(desde) && esFechaValida(hasta);
  const dias = fechasValidas && desde <= hasta ? laborablesEntre(desde, hasta) : [];
  const tocaCerrado = dias.some((f) => datos.mesesCerrados.includes(mesDeFecha(f)));
  const error = !fechasValidas
    ? "Indica las dos fechas."
    : desde > hasta
      ? "La fecha inicial no puede ser posterior a la final."
      : dias.length === 0
        ? "El periodo no tiene días laborables."
        : dias.length > MAX_DIAS_RANGO
          ? `Como máximo ${MAX_DIAS_RANGO} días laborables por periodo.`
          : tocaCerrado
            ? "El periodo incluye un mes cerrado."
            : null;
  const valido = error === null && motivo.trim().length > 0;

  const campo =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base focus:border-teal-600 focus:outline-2 focus:outline-teal-600 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <Dialogo
      titulo="Marcar periodo sin clase"
      onCerrar={ocupado ? undefined : onCerrar}
      pie={
        <div className="flex gap-2">
          <button
            type="button"
            className={`${claseBotonPrimario} flex-1`}
            disabled={ocupado || !valido}
            aria-busy={ocupado}
            onClick={() => onConfirmar(desde, hasta, motivo.trim())}
          >
            {ocupado ? "Guardando…" : `Marcar ${dias.length === 1 ? "1 día" : `${dias.length} días`}`}
          </button>
          <button type="button" className={claseBotonSecundario} disabled={ocupado} onClick={onCerrar}>
            Cancelar
          </button>
        </div>
      }
    >
      <fieldset disabled={ocupado} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-desde`} className="mb-1 block text-sm font-medium">
              Desde
            </label>
            <input id={`${id}-desde`} type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={campo} />
          </div>
          <div>
            <label htmlFor={`${id}-hasta`} className="mb-1 block text-sm font-medium">
              Hasta
            </label>
            <input id={`${id}-hasta`} type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={campo} />
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-motivo`} className="mb-1 block text-sm font-medium">
            Motivo
          </label>
          <input
            id={`${id}-motivo`}
            type="text"
            value={motivo}
            maxLength={60}
            placeholder="Vacaciones de Navidad"
            onChange={(e) => setMotivo(e.target.value)}
            className={campo}
          />
          <div className="mt-2 flex flex-wrap gap-2" aria-label="Sugerencias de motivo">
            {SUGERENCIAS_PERIODO.map((s) => (
              <button
                key={s}
                type="button"
                className="min-h-9 rounded-full border border-zinc-300 px-3 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
                onClick={() => setMotivo(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <p aria-live="polite" className={`text-sm ${error ? "text-red-700 dark:text-red-300" : ""}`}>
          {error ??
            `Se marcarán ${dias.length} ${dias.length === 1 ? "día laborable" : "días laborables"} como «sin clase». ` +
              "Los días ya registrados conservan sus trayectos y su conductor."}
        </p>
      </fieldset>
    </Dialogo>
  );
}
