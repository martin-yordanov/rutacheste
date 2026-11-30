import { connection } from "next/server";
import { Suspense } from "react";

import { comprobarAlmacen } from "@/lib/estado";

async function EstadoConexion() {
  await connection();
  const estado = await comprobarAlmacen();

  if (!estado.ok) {
    return (
      <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
        Sin conexión con el almacén: {estado.error}
      </p>
    );
  }
  return (
    <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
      Conectado con el almacén.{" "}
      {estado.existeArchivo ? "data.json existe." : "data.json aún no existe (se creará al guardar por primera vez)."}
    </p>
  );
}

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">RutaCheste</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Comprobando la conexión…</p>}>
        <EstadoConexion />
      </Suspense>
    </main>
  );
}
