import type { TextosReglas } from "@/lib/reglas";

/** Contenido de las reglas. Todos los importes llegan ya calculados desde config (lib/reglas.ts). */
export function ContenidoReglas({ textos: t }: { textos: TextosReglas }) {
  const reglas: { titulo: string; cuerpo: React.ReactNode }[] = [
    {
      titulo: "📅 Horario",
      cuerpo: (
        <>
          Lunes y martes conduce {t.nombreEthan}; jueves y viernes, {t.nombreYo}. Los miércoles se alternan cada
          semana.
        </>
      ),
    },
    {
      titulo: "🛣️ Se cobra por trayecto",
      cuerpo: (
        <>
          La ida y la vuelta se cuentan por separado. Precio por trayecto = {t.precioMensual} × 2 ÷{" "}
          {t.diasReferencia} días ÷ 2 = <Importe>{t.precioTrayecto}</Importe>.
        </>
      ),
    },
    {
      titulo: "✅ Vienes e inicias Tribbu",
      cuerpo: (
        <>
          Pagas {t.precioTrayecto} − descuento Tribbu ({t.descuentoTribbu}) = <Importe>{t.importeTribbu}</Importe> por
          trayecto. El descuento es lo que el conductor cobra de Tribbu gracias a ti.
        </>
      ),
    },
    {
      titulo: "🚗 Vienes sin iniciar Tribbu",
      cuerpo: (
        <>
          Pagas el trayecto completo: <Importe>{t.precioTrayecto}</Importe>.
          {t.sinTribbuPorDefecto && (
            <>
              {" "}
              Es el estado por defecto de {t.sinTribbuPorDefecto}, porque{" "}
              {t.sinTribbuPorDefectoVarios ? "no usan" : "no usa"} la app.
            </>
          )}
        </>
      ),
    },
    {
      titulo: "❌ No vienes",
      cuerpo: (
        <>
          Pagas <Importe>{t.importeNoViene}</Importe> por trayecto, porque la plaza estaba reservada. Sale más caro
          que venir con Tribbu porque ese día el conductor no cobra nada de Tribbu por ti.
        </>
      ),
    },
    {
      titulo: "🎉 Festivos y días sin clase",
      cuerpo: <>No se cobran.</>,
    },
    {
      titulo: "💶 A quién se paga",
      cuerpo: (
        <>
          El dinero de cada día va al conductor al que le tocaba según el horario. Si conduce el otro, se apunta un
          día debido que se devuelve conduciendo.
        </>
      ),
    },
    {
      titulo: "📄 A final de mes",
      cuerpo: <>Se genera un PDF con lo que paga cada uno.</>,
    },
  ];

  return (
    <ol className="space-y-4">
      {reglas.map((r, i) => (
        <li key={r.titulo} className="flex gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-800 dark:bg-teal-900 dark:text-teal-100"
          >
            {i + 1}
          </span>
          <div>
            <h3 className="font-semibold">{r.titulo}</h3>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{r.cuerpo}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Importe({ children }: { children: React.ReactNode }) {
  return <strong className="whitespace-nowrap text-zinc-950 dark:text-white">{children}</strong>;
}
