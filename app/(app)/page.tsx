import { redirect } from "next/navigation";
import { Suspense } from "react";

import { VistaMes } from "@/components/VistaMes";
import { leerDatos } from "@/lib/almacen";
import { requerirSesion } from "@/lib/auth";
import { datosParaCliente } from "@/lib/calendario";
import { mensajeErrorLectura } from "@/lib/estado";
import { esMesValido, hoyMadrid, mesDeFecha, partesMes } from "@/lib/fechas";
import { festivosDelMes } from "@/lib/festivos";

/** Pantalla principal: calendario del mes (`?mes=YYYY-MM`) y resumen. */
export default function Inicio({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-4 sm:py-6">
      <Suspense fallback={<EsqueletoMes />}>
        <Mes searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Mes({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sesion = await requerirSesion();
  const { mes: parametro } = await searchParams;
  const hoy = hoyMadrid();

  let datos;
  try {
    ({ datos } = await leerDatos());
  } catch (error) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
        No se han podido leer los datos: {mensajeErrorLectura(error)}
      </p>
    );
  }

  // Los meses anteriores al de fechaInicio no existen (5.10): por defecto, el mes actual o el de inicio.
  const mesInicio = mesDeFecha(datos.config.fechaInicio);
  const mesPorDefecto = maxMes(mesDeFecha(hoy), mesInicio);
  if (parametro !== undefined && (typeof parametro !== "string" || !esMesValido(parametro))) {
    redirect(`/?mes=${mesPorDefecto}`);
  }
  if (parametro !== undefined && parametro < mesInicio) redirect(`/?mes=${mesInicio}`);
  const mes = parametro ?? mesPorDefecto;

  const { año, mes: numeroMes } = partesMes(mes);
  return (
    <VistaMes
      key={mes}
      mes={mes}
      hoy={hoy}
      usuario={sesion.usuario}
      datos={datosParaCliente(datos, mes)}
      festivos={festivosDelMes(año, numeroMes)}
    />
  );
}

const maxMes = (a: string, b: string) => (a > b ? a : b);

function EsqueletoMes() {
  const bloque = "animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800";
  return (
    <div aria-busy="true" aria-label="Cargando el calendario" className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className={`${bloque} h-10 w-10`} />
          <div className={`${bloque} h-7 w-44`} />
          <div className={`${bloque} h-10 w-10`} />
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {Array.from({ length: 25 }, (_, i) => (
            <div key={i} className={`${bloque} h-[4.5rem] sm:h-24`} />
          ))}
        </div>
      </div>
      <div className={`${bloque} mt-6 h-72 lg:mt-0`} />
    </div>
  );
}
