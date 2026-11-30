"use client"; // Los límites de error tienen que ser componentes de cliente

import Link from "next/link";

/** Error inesperado en una página. No muestra detalles técnicos: solo el código para buscarlo en los logs. */
export default function ErrorPagina({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <main
      role="alert"
      className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center"
    >
      <p aria-hidden="true" className="text-5xl">
        🚧
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">Algo ha salido mal</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Ha ocurrido un error inesperado. Vuelve a intentarlo y, si se repite, recarga la página.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          Reintentar
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 px-5 font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Volver al calendario
        </Link>
      </div>
      {digest && <p className="text-xs text-zinc-500">Código del error: {digest}</p>}
    </main>
  );
}
