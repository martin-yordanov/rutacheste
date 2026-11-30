import type { MetadataRoute } from "next";

/** PWA básica (sin service worker): permite añadir RutaCheste a la pantalla de inicio del móvil. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RutaCheste",
    short_name: "RutaCheste",
    description: "Coche compartido a Cheste",
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f766e",
    background_color: "#ffffff",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
