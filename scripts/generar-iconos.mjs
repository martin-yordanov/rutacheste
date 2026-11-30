#!/usr/bin/env node
/**
 * Genera los iconos de RutaCheste a partir de un SVG propio (una carretera con «RC»).
 *
 *   npm run generar-iconos
 *
 * Salida (se suben al repo; solo hace falta volver a ejecutarlo si cambia el diseño):
 *   app/icon.svg            favicon vectorial (navegadores modernos)
 *   app/favicon.ico         16, 32 y 48 px (navegadores antiguos)
 *   app/apple-icon.png      180 × 180 (pantalla de inicio de iOS)
 *   public/iconos/icono-192.png, icono-512.png           manifest (purpose "any")
 *   public/iconos/icono-maskable-512.png                 manifest (purpose "maskable", con margen de seguridad)
 *
 * Usa sharp, que ya instala Next.js como dependencia.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.error("No se encuentra «sharp». Ejecuta `npm install` y vuelve a intentarlo.");
  process.exit(1);
}

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

const VERDE = "#0f766e"; // teal-700, el color principal de la interfaz
const ASFALTO = "#134e4a"; // teal-900
const LINEA = "#fbbf24"; // amber-400

/**
 * Dibujo en un lienzo de 512 × 512. Las letras son trazos (no texto) para no depender de fuentes.
 * `escala` < 1 encoge las letras hacia el centro (iconos maskable y apple-icon).
 */
function dibujo(escala = 1) {
  const t = (512 * (1 - escala)) / 2;
  const carretera = "M -40 440 C 110 360, 300 500, 552 392";
  // La carretera siempre va de borde a borde; solo las letras se encogen hacia la zona segura.
  return `
  <path d="${carretera}" fill="none" stroke="${ASFALTO}" stroke-width="86" />
  <path d="${carretera}" fill="none" stroke="${LINEA}" stroke-width="10" stroke-linecap="round" stroke-dasharray="30 26" />
  <g transform="translate(${t} ${t}) scale(${escala})">
    <g fill="none" stroke="#ffffff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round">
      <path d="M120 115 V295" />
      <path d="M120 115 H175 A47 47 0 0 1 175 209 H120" />
      <path d="M168 209 L222 295" />
      <path d="M413.6 141.4 A90 90 0 1 0 413.6 268.6" />
    </g>
  </g>`;
}

const svgRedondeado = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${VERDE}" />${dibujo()}
</svg>
`;

// iOS y Android recortan ellos mismos: fondo a sangre y contenido dentro de la zona segura (80 %).
const svgCuadrado = (escala) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${VERDE}" />${dibujo(escala)}
</svg>
`;

const png = (svg, lado) => sharp(Buffer.from(svg)).resize(lado, lado).png({ compressionLevel: 9 }).toBuffer();

/** .ico con imágenes PNG embebidas (formato admitido por todos los navegadores actuales). */
function crearIco(imagenes) {
  const cabecera = Buffer.alloc(6);
  cabecera.writeUInt16LE(0, 0); // reservado
  cabecera.writeUInt16LE(1, 2); // tipo: icono
  cabecera.writeUInt16LE(imagenes.length, 4);
  const entradas = [];
  let desplazamiento = 6 + 16 * imagenes.length;
  for (const { lado, datos } of imagenes) {
    const e = Buffer.alloc(16);
    e.writeUInt8(lado >= 256 ? 0 : lado, 0);
    e.writeUInt8(lado >= 256 ? 0 : lado, 1);
    e.writeUInt8(0, 2); // paleta
    e.writeUInt8(0, 3); // reservado
    e.writeUInt16LE(1, 4); // planos
    e.writeUInt16LE(32, 6); // bits por píxel
    e.writeUInt32LE(datos.length, 8);
    e.writeUInt32LE(desplazamiento, 12);
    desplazamiento += datos.length;
    entradas.push(e);
  }
  return Buffer.concat([cabecera, ...entradas, ...imagenes.map((i) => i.datos)]);
}

function guardar(ruta, contenido) {
  const absoluta = join(raiz, ruta);
  mkdirSync(dirname(absoluta), { recursive: true });
  writeFileSync(absoluta, contenido);
  console.log(`✓ ${ruta}`);
}

guardar("app/icon.svg", svgRedondeado);
guardar(
  "app/favicon.ico",
  crearIco(await Promise.all([16, 32, 48].map(async (lado) => ({ lado, datos: await png(svgRedondeado, lado) })))),
);
guardar("app/apple-icon.png", await png(svgCuadrado(0.86), 180));
guardar("public/iconos/icono-192.png", await png(svgRedondeado, 192));
guardar("public/iconos/icono-512.png", await png(svgRedondeado, 512));
guardar("public/iconos/icono-maskable-512.png", await png(svgCuadrado(0.8), 512));
