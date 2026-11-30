#!/usr/bin/env node
/**
 * Genera la variable PASSWORD_HASH_YO o PASSWORD_HASH_ETHAN para .env.local / Vercel.
 *
 *   npm run hash
 *
 * Pide la contraseña sin mostrarla (dos veces), genera el hash bcrypt (coste 12), lo codifica en base64
 * e imprime SOLO la línea lista para pegar. La contraseña nunca se acepta como argumento para que no
 * quede en el historial de la terminal. Funciona en Windows (PowerShell/cmd), Linux y macOS.
 */
import bcrypt from "bcryptjs";

const COSTE = 12;
const LONGITUD_MINIMA = 8;
const BYTES_MAXIMOS = 72; // bcrypt ignora lo que pase de 72 bytes

const VARIABLES = { "1": ["PASSWORD_HASH_YO", "Martin"], "2": ["PASSWORD_HASH_ETHAN", "Ethan"] };

/** Mensajes al usuario por stderr; por stdout solo sale la línea final. */
const decir = (texto) => process.stderr.write(texto);

function fallar(mensaje) {
  decir(`\nError: ${mensaje}\n`);
  process.exit(1);
}

/**
 * Lee una línea de la terminal en modo raw. Con `oculto`, no se muestra nada de lo que se escribe.
 * Admite borrar (Retroceso), pegar y cancelar con Ctrl+C.
 */
function leerLinea(pregunta, { oculto = false } = {}) {
  const entrada = process.stdin;
  if (!entrada.isTTY) {
    fallar("ejecuta este script en una terminal interactiva (npm run hash).");
  }
  decir(pregunta);
  return new Promise((resolver) => {
    let valor = "";
    const terminar = () => {
      entrada.removeListener("data", alRecibir);
      entrada.setRawMode(false);
      entrada.pause();
      decir("\n");
      resolver(valor);
    };
    const alRecibir = (trozo) => {
      // Secuencias de escape (flechas, Supr…): se ignoran enteras.
      if (trozo.startsWith("\u001b")) return;
      for (const caracter of trozo) {
        if (caracter === "\r" || caracter === "\n") return terminar();
        if (caracter === "\u0003") {
          entrada.setRawMode(false);
          decir("\nCancelado.\n");
          process.exit(130);
        }
        if (caracter === "\u007f" || caracter === "\b") {
          if (valor.length > 0) {
            valor = Array.from(valor).slice(0, -1).join("");
            if (!oculto) decir("\b \b");
          }
          continue;
        }
        if (caracter < " ") continue; // otros caracteres de control
        valor += caracter;
        if (!oculto) decir(caracter);
      }
    };
    entrada.setEncoding("utf8");
    entrada.setRawMode(true);
    entrada.resume();
    entrada.on("data", alRecibir);
  });
}

async function principal() {
  decir("¿Para quién es la contraseña?\n  1) Martin\n  2) Ethan\n");
  const opcion = (await leerLinea("Elige 1 o 2: ")).trim();
  const elegido = VARIABLES[opcion];
  if (!elegido) fallar('opción no válida: escribe "1" (Martin) o "2" (Ethan).');
  const [variable, nombre] = elegido;

  const contrasena = await leerLinea(`Contraseña de ${nombre} (no se mostrará): `, { oculto: true });
  if (Array.from(contrasena).length < LONGITUD_MINIMA) {
    fallar(`la contraseña debe tener al menos ${LONGITUD_MINIMA} caracteres.`);
  }
  if (Buffer.byteLength(contrasena, "utf8") > BYTES_MAXIMOS) {
    fallar(`la contraseña es demasiado larga (máximo ${BYTES_MAXIMOS} bytes).`);
  }
  const repetida = await leerLinea("Repite la contraseña: ", { oculto: true });
  if (repetida !== contrasena) fallar("las contraseñas no coinciden. Vuelve a ejecutar npm run hash.");

  decir("Generando hash (tarda unos segundos)…\n\n");
  const hash = await bcrypt.hash(contrasena, COSTE);
  const base64 = Buffer.from(hash, "utf8").toString("base64");

  decir(`Pega esta línea en .env.local (y como variable ${variable} en Vercel):\n\n`);
  process.stdout.write(`${variable}=${base64}\n`);
}

principal().catch((error) => fallar(error instanceof Error ? error.message : String(error)));
