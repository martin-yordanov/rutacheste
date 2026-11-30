"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";

import { marcarReglasVistas } from "@/app/_acciones/reglas";
import { ContenidoReglas } from "@/components/ContenidoReglas";
import type { TextosReglas } from "@/lib/reglas";

/** Ids de las zonas que quedan inertes (no enfocables ni clicables) mientras el modal está abierto. */
export const IDS_FONDO = ["cabecera-app", "contenido-app"];

const SELECTOR_ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props {
  textos: TextosReglas;
  /** "obligatorio": solo se cierra con "Entendido" (y se guarda). "consulta": se cierra con X, Escape o fuera. */
  modo: "obligatorio" | "consulta";
  onCerrar: () => void;
}

export function ModalReglas({ textos, modo, onCerrar }: Props) {
  const obligatorio = modo === "obligatorio";
  const idTitulo = useId();
  const dialogoRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciarTransicion] = useTransition();

  // Al abrir: fondo inerte, sin scroll y foco en el título. Al cerrar: se restaura todo.
  useEffect(() => {
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fondos = IDS_FONDO.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    fondos.forEach((el) => (el.inert = true));
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    tituloRef.current?.focus();
    return () => {
      fondos.forEach((el) => (el.inert = false));
      document.body.style.overflow = overflowAnterior;
      focoAnterior?.focus();
    };
  }, []);

  // Teclado: Escape (solo en consulta) y foco atrapado dentro del diálogo.
  useEffect(() => {
    function alPulsarTecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!obligatorio) onCerrar();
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
  }, [obligatorio, onCerrar]);

  function alPulsarEntendido() {
    if (!obligatorio) {
      onCerrar();
      return;
    }
    setError(null);
    iniciarTransicion(async () => {
      try {
        const resultado = await marcarReglasVistas();
        if (resultado.ok) onCerrar();
        else setError(resultado.error);
      } catch {
        setError("No se ha podido conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (!obligatorio && e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 pt-5 pb-4 dark:border-zinc-800">
          <div>
            <h2
              ref={tituloRef}
              id={idTitulo}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight outline-none"
            >
              Reglas del coche compartido
            </h2>
            {obligatorio && (
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Léelas antes de empezar. Solo se muestran esta vez.
              </p>
            )}
          </div>
          {!obligatorio && (
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="-mt-1 -mr-2 rounded-full p-2 text-2xl leading-none text-zinc-500 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-zinc-800"
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <div className="overflow-y-auto px-5 py-4">
          <ContenidoReglas textos={textos} />
        </div>

        <div className="border-t border-zinc-200 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800">
          {error && (
            <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={alPulsarEntendido}
            disabled={guardando}
            aria-busy={guardando}
            className="w-full rounded-xl bg-teal-700 px-4 py-3 text-base font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60"
          >
            {guardando ? "Guardando…" : error ? "Reintentar" : "Entendido"}
          </button>
        </div>
      </div>
    </div>
  );
}
