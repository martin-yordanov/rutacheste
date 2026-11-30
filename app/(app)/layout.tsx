import { Suspense } from "react";

import { Cabecera, EsqueletoCabecera } from "@/components/Cabecera";
import { leerDatos } from "@/lib/almacen";
import { requerirSesion } from "@/lib/auth";
import { prepararTextosReglas, type TextosReglas } from "@/lib/reglas";
import { registrarError } from "@/lib/registro";

/** Layout de las páginas protegidas: cabecera común + ventana de reglas. */
export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* La sesión se lee en tiempo de petición: detrás de <Suspense> para no bloquear el resto. */}
      <Suspense fallback={<EsqueletoCabecera />}>
        <ZonaUsuario />
      </Suspense>
      <div id="contenido-app" className="flex flex-1 flex-col">
        {children}
      </div>
    </>
  );
}

async function ZonaUsuario() {
  const sesion = await requerirSesion();

  let textos: TextosReglas | null = null;
  let reglasPendientes = false;
  try {
    const { datos } = await leerDatos();
    textos = prepararTextosReglas(datos.config, datos.personas);
    reglasPendientes = !datos.reglasVistas[sesion.usuario];
  } catch (error) {
    // El estado del almacén ya se muestra en la página; aquí solo se desactiva "Ver reglas".
    registrarError("No se han podido leer los datos para la cabecera", error);
  }

  return <Cabecera nombre={sesion.nombre} textos={textos} reglasPendientes={reglasPendientes} />;
}
