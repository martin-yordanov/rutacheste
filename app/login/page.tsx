import type { Metadata } from "next";

import { FormularioLogin } from "@/components/FormularioLogin";

export const metadata: Metadata = {
  title: "Entrar · RutaCheste",
};

export default function PaginaLogin() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-5 py-12">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-teal-800 dark:text-teal-300">RutaCheste</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Coche compartido a Cheste</p>
      </div>
      <FormularioLogin />
    </main>
  );
}
