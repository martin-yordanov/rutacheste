"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface Aviso {
  id: number;
  tipo: "exito" | "error";
  texto: string;
}

const MAX_AVISOS = 3;
const DURACION_MS = { exito: 4000, error: 8000 };

/** Avisos breves (toasts). Como mucho se muestran 3: los más antiguos se descartan. */
export function useAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const siguienteId = useRef(1);
  const temporizadores = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const quitar = useCallback((id: number) => {
    clearTimeout(temporizadores.current.get(id));
    temporizadores.current.delete(id);
    setAvisos((lista) => lista.filter((a) => a.id !== id));
  }, []);

  const avisar = useCallback(
    (tipo: Aviso["tipo"], texto: string) => {
      const id = siguienteId.current++;
      setAvisos((lista) => [...lista, { id, tipo, texto }].slice(-MAX_AVISOS));
      temporizadores.current.set(
        id,
        setTimeout(() => quitar(id), DURACION_MS[tipo]),
      );
    },
    [quitar],
  );

  useEffect(() => {
    const mapa = temporizadores.current;
    return () => mapa.forEach(clearTimeout);
  }, []);

  return { avisos, avisar, quitar };
}

export function ListaAvisos({ avisos, onQuitar }: { avisos: Aviso[]; onQuitar: (id: number) => void }) {
  if (avisos.length === 0 || typeof document === "undefined") return null;
  // En un portal para que no quede inerte cuando hay un diálogo abierto.
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {avisos.map((a) => (
        <div
          key={a.id}
          role={a.tipo === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ${
            a.tipo === "error" ? "bg-red-700 text-white" : "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
          }`}
        >
          <span aria-hidden="true">{a.tipo === "error" ? "⚠️" : "✓"}</span>
          <p className="flex-1">{a.texto}</p>
          <button
            type="button"
            onClick={() => onQuitar(a.id)}
            aria-label="Cerrar aviso"
            className="-my-1 -mr-2 rounded px-2 text-lg leading-none opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
          >
            ×
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
