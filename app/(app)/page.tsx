import { Suspense } from "react";

import { requerirSesion } from "@/lib/auth";
import { comprobarAlmacen } from "@/lib/estado";

/** Página de inicio provisional (el calendario llega en la fase 4). */
export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-sm text-zinc-500">Cargando…</p>}>
        <Panel />
      </Suspense>
    </main>
  );
}

async function Panel() {
  const sesion = await requerirSesion();
  const estado = await comprobarAlmacen();

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {sesion.nombre} 👋</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">El calendario de viajes llegará pronto.</p>
      </div>
      {estado.ok ? (
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
          Conectado con el almacén.{" "}
          {estado.existeArchivo
            ? "data.json existe."
            : "data.json aún no existe (se creará al guardar por primera vez)."}
        </p>
      ) : (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          Sin conexión con el almacén: {estado.error}
        </p>
      )}
    </>
  );
}
