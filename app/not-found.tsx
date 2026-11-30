import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada · RutaCheste" };

export default function NoEncontrada() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center">
      <p aria-hidden="true" className="text-5xl">
        🛣️
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">Esta página no existe</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Puede que el enlace esté mal escrito o que ya no exista.</p>
      <Link
        href="/"
        className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
      >
        Volver al calendario
      </Link>
    </main>
  );
}
