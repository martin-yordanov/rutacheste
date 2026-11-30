"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

/** Zonas de la página que quedan inertes (ni enfocables ni clicables) mientras hay un diálogo abierto. */
export const IDS_FONDO = ["cabecera-app", "contenido-app"];

const SELECTOR_ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props {
  titulo: string;
  subtitulo?: React.ReactNode;
  /**
   * Petición de cierre (X, Escape o clic fuera). Si no se pasa, el diálogo es obligatorio:
   * no tiene X y no se cierra con Escape ni pulsando fuera.
   */
  onCerrar?: () => void;
  /** "centro": ventana centrada (hoja inferior en móvil). "panel": hoja inferior en móvil, panel lateral en escritorio. */
  variante?: "centro" | "panel";
  /** Renderiza en el sitio en vez de en un portal (necesario si se pinta ya en el HTML del servidor). */
  enLinea?: boolean;
  pie?: React.ReactNode;
  children: React.ReactNode;
}

/** Diálogo modal accesible: role="dialog", aria-modal, foco atrapado y foco inicial en el título. */
export function Dialogo({ titulo, subtitulo, onCerrar, variante = "centro", enLinea = false, pie, children }: Props) {
  const idTitulo = useId();
  const dialogoRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const cerrable = onCerrar !== undefined;

  // Al abrir: fondo inerte, sin scroll y foco en el título. Al cerrar: se restaura todo y el foco vuelve.
  useEffect(() => {
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fondos = IDS_FONDO.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => !!el && !el.contains(dialogoRef.current),
    );
    const inertesAntes = fondos.map((el) => el.inert);
    fondos.forEach((el) => (el.inert = true));
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    tituloRef.current?.focus();
    return () => {
      fondos.forEach((el, i) => (el.inert = inertesAntes[i]));
      document.body.style.overflow = overflowAnterior;
      if (focoAnterior?.isConnected) focoAnterior.focus();
    };
  }, []);

  // Teclado: Escape (si es cerrable) y foco atrapado dentro del diálogo.
  useEffect(() => {
    function alPulsarTecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCerrar?.();
        return;
      }
      if (e.key !== "Tab" || !dialogoRef.current) return;
      const enfocables = Array.from(dialogoRef.current.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES));
      if (enfocables.length === 0) {
        e.preventDefault();
        return;
      }
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const activo = document.activeElement;
      const fuera = !dialogoRef.current.contains(activo);
      if (e.shiftKey && (fuera || activo === primero || activo === tituloRef.current)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (fuera || activo === ultimo)) {
        e.preventDefault();
        primero.focus();
      }
    }
    document.addEventListener("keydown", alPulsarTecla);
    return () => document.removeEventListener("keydown", alPulsarTecla);
  }, [onCerrar]);

  const panel = variante === "panel";
  const contenido = (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-black/60 ${
        panel ? "items-end lg:items-stretch lg:justify-end" : "items-end sm:items-center sm:p-4"
      }`}
      onMouseDown={(e) => {
        if (cerrable && e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className={`flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl dark:bg-zinc-900 ${
          panel ? "lg:h-full lg:max-h-none lg:max-w-md lg:rounded-none" : "max-w-lg sm:rounded-2xl"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 pt-5 pb-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2
              ref={tituloRef}
              id={idTitulo}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight outline-none"
            >
              {titulo}
            </h2>
            {subtitulo && <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{subtitulo}</div>}
          </div>
          {cerrable && (
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="-mt-1 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-zinc-500 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-zinc-800"
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {pie && (
          <div className="border-t border-zinc-200 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800">
            {pie}
          </div>
        )}
      </div>
    </div>
  );

  if (enLinea) return contenido;
  if (typeof document === "undefined") return null;
  return createPortal(contenido, document.body);
}
