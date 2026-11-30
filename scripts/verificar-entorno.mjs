#!/usr/bin/env node
/**
 * Comprueba las variables de entorno de RutaCheste (sección 4 de CLAUDE.md) SIN imprimir nunca sus valores.
 *
 *   npm run verificar-entorno
 *
 * Lee .env.local (si existe) y process.env; si una variable está en los dos, gana process.env (como en Vercel).
 * Sale con código 1 si alguna comprobación falla (❌). Los avisos (⚠️) no hacen fallar.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const RUTA_ENV = join(raiz, ".env.local");

/** Parser mínimo de .env: CLAVE=valor, comentarios con #, comillas opcionales alrededor del valor. */
function leerEnvLocal() {
  if (!existsSync(RUTA_ENV)) return {};
  const valores = {};
  for (const linea of readFileSync(RUTA_ENV, "utf8").split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(linea);
    if (!m) continue;
    let valor = m[2].trim();
    const comillas = /^(['"])(.*)\1$/.exec(valor);
    if (comillas) valor = comillas[2];
    else valor = valor.replace(/\s+#.*$/, "");
    valores[m[1]] = valor;
  }
  return valores;
}

const envLocal = leerEnvLocal();
const valor = (nombre) => {
  const delProceso = process.env[nombre];
  return delProceso !== undefined && delProceso !== "" ? delProceso : envLocal[nombre];
};

const REGEX_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const REGEX_BCRYPT = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const esBase64 = (v) => v.length % 4 === 0 && REGEX_BASE64.test(v);
const tieneComillas = (v) => /^["'].*["']$/.test(v);

/** Cada comprobación devuelve { estado: "ok" | "aviso" | "error", motivo }. */
const ok = (motivo = "correcta") => ({ estado: "ok", motivo });
const aviso = (motivo) => ({ estado: "aviso", motivo });
const error = (motivo) => ({ estado: "error", motivo });

function obligatoria(v, comprobar = () => ok()) {
  if (v === undefined || v.trim() === "") return error("falta o está vacía");
  if (tieneComillas(v)) return error("el valor lleva comillas: quítalas (en Vercel se pega sin comillas)");
  if (v !== v.trim()) return error("tiene espacios al principio o al final");
  return comprobar(v);
}

function hashContrasena(v) {
  return obligatoria(v, (x) => {
    if (x.startsWith("$2")) return error("es el hash sin codificar: pega la línea que imprime `npm run hash` (base64)");
    if (!esBase64(x)) return error("no es base64 válido; vuelve a generarla con `npm run hash`");
    const hash = Buffer.from(x, "base64").toString("utf8");
    if (!REGEX_BCRYPT.test(hash)) return error("el base64 no contiene un hash bcrypt válido; vuelve a generarla con `npm run hash`");
    const coste = Number(hash.slice(4, 6));
    return coste < 10 ? aviso(`hash bcrypt válido, pero con coste bajo (${coste}); se recomienda 12`) : ok("hash bcrypt válido");
  });
}

const comprobaciones = {
  GITHUB_TOKEN: (v) =>
    obligatoria(v, (x) =>
      x.startsWith("github_pat_")
        ? ok("token de grano fino")
        : aviso('no empieza por "github_pat_": ¿es un token de grano fino? (se recomienda que lo sea)'),
    ),
  GITHUB_OWNER: (v) => obligatoria(v, (x) => (/^[A-Za-z0-9-]+$/.test(x) ? ok() : error("no parece un usuario de GitHub válido"))),
  GITHUB_REPO: (v) =>
    obligatoria(v, (x) =>
      x.includes("/") ? error('pon solo el nombre del repo (sin "usuario/")') : x === "rutacheste-datos" ? ok() : aviso(`se esperaba "rutacheste-datos"`),
    ),
  GITHUB_DATA_PATH: (v) => (v === undefined || v.trim() === "" ? aviso('vacía: se usará "data.json"') : obligatoria(v)),
  GITHUB_BRANCH: (v) => (v === undefined || v.trim() === "" ? aviso('vacía: se usará "main"') : obligatoria(v)),
  AUTH_SECRET: (v) =>
    obligatoria(v, (x) => {
      if (!esBase64(x)) return error("no es base64 válido");
      const bytes = Buffer.from(x, "base64").length;
      return bytes >= 32 ? ok(`base64 de ${bytes} bytes`) : error(`solo tiene ${bytes} bytes (mínimo 32)`);
    }),
  PASSWORD_HASH_YO: hashContrasena,
  PASSWORD_HASH_ETHAN: hashContrasena,
};

const ICONO = { ok: "✅", aviso: "⚠️ ", error: "❌" };
console.log(
  existsSync(RUTA_ENV)
    ? "Comprobando .env.local y variables del proceso (los valores no se muestran):\n"
    : "No hay .env.local: comprobando solo las variables del proceso (los valores no se muestran):\n",
);
let errores = 0;
let avisos = 0;
for (const [nombre, comprobar] of Object.entries(comprobaciones)) {
  const r = comprobar(valor(nombre));
  if (r.estado === "error") errores++;
  if (r.estado === "aviso") avisos++;
  console.log(`${ICONO[r.estado]} ${nombre.padEnd(20)} ${r.motivo}`);
}
console.log(
  errores
    ? `\n${errores} ${errores === 1 ? "variable con problemas" : "variables con problemas"}. Corrígelas antes de desplegar.`
    : `\nTodo correcto${avisos ? ` (${avisos} ${avisos === 1 ? "aviso" : "avisos"})` : ""}.`,
);
process.exit(errores ? 1 : 0);
