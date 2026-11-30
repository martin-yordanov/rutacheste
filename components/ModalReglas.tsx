"use client";

import { useState, useTransition } from "react";

import { marcarReglasVistas } from "@/app/_acciones/reglas";
import { ContenidoReglas } from "@/components/ContenidoReglas";
import { Dialogo } from "@/components/Dialogo";
import type { TextosReglas } from "@/lib/reglas";

interface Props {
  textos: TextosReglas;
  /** "obligatorio": solo se cierra con "Entendido" (y se guarda). "consulta": se cierra con X, Escape o fuera. */
  modo: "obligatorio" | "consulta";
  onCerrar: () => void;
}

export function ModalReglas({ textos, modo, onCerrar }: Props) {
  const obligatorio = modo === "obligatorio";
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciarTransicion] = useTransition();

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
    <Dialogo
      titulo="Reglas del coche compartido"
      subtitulo={obligatorio ? "Léelas antes de empezar. Solo se muestran esta vez." : undefined}
      onCerrar={obligatorio ? undefined : onCerrar}
      // El modal obligatorio ya viene en el HTML del servidor: se pinta en el sitio, sin portal.
      enLinea
      pie={
        <>
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
            >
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
        </>
      }
    >
      <ContenidoReglas textos={textos} />
    </Dialogo>
  );
}
