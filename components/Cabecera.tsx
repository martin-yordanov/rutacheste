"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { cerrarSesionAccion } from "@/app/_acciones/sesion";
import { ModalReglas } from "@/components/ModalReglas";
import type { TextosReglas } from "@/lib/reglas";

interface Props {
  nombre: string;
  /** null si no se han podido leer los datos (no se pueden mostrar las reglas). */
  textos: TextosReglas | null;
  /** true si el usuario aún no ha aceptado las reglas (reglasVistas[usuario] === false). */
  reglasPendientes: boolean;
}

const claseBoton =
  "rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function Cabecera({ nombre, textos, reglasPendientes }: Props) {
  const [modal, setModal] = useState<"obligatorio" | "consulta" | null>(
    reglasPendientes && textos ? "obligatorio" : null,
  );
  const cerrarModal = useCallback(() => setModal(null), []);

  return (
    <>
      <EsqueletoCabecera id="cabecera-app">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Hola, <span className="font-semibold text-zinc-900 dark:text-zinc-100">{nombre}</span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={claseBoton}
            onClick={() => setModal("consulta")}
            disabled={!textos}
            title={textos ? undefined : "No se han podido cargar las reglas"}
          >
            Ver reglas
          </button>
          <form action={cerrarSesionAccion}>
            <button type="submit" className={claseBoton}>
              Cerrar sesión
            </button>
          </form>
        </div>
      </EsqueletoCabecera>

      {modal && textos && <ModalReglas textos={textos} modo={modal} onCerrar={cerrarModal} />}
    </>
  );
}

/** Estructura común de la cabecera; también sirve de fallback mientras se lee la sesión. */
export function EsqueletoCabecera({ id, children }: { id?: string; children?: React.ReactNode }) {
  return (
    <header id={id} className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight text-teal-800 dark:text-teal-300">
          RutaCheste
        </Link>
        {children}
      </div>
    </header>
  );
}
