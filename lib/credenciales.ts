import "server-only";

import bcrypt from "bcryptjs";

import { ErrorConfiguracion } from "@/lib/errores";
import { esquemaIdConductor } from "@/lib/esquema";
import type { IdConductor } from "@/lib/tipos";

const VARIABLE_HASH: Record<IdConductor, string> = {
  yo: "PASSWORD_HASH_YO",
  ethan: "PASSWORD_HASH_ETHAN",
};

const REGEX_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const REGEX_BCRYPT = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

/** Lee y decodifica el hash bcrypt (guardado en base64) de un conductor. */
function leerHash(usuario: IdConductor, entorno: Record<string, string | undefined>): string {
  const variable = VARIABLE_HASH[usuario];
  const valor = entorno[variable]?.trim() ?? "";
  if (!valor) {
    throw new ErrorConfiguracion(`Falta la variable de entorno ${variable}. Genérala con \`npm run hash\`.`);
  }
  if (valor.length % 4 !== 0 || !REGEX_BASE64.test(valor)) {
    throw new ErrorConfiguracion(`${variable} no es base64 válido. Genérala de nuevo con \`npm run hash\`.`);
  }
  const hash = Buffer.from(valor, "base64").toString("utf8");
  if (!REGEX_BCRYPT.test(hash)) {
    throw new ErrorConfiguracion(`${variable} no contiene un hash bcrypt válido. Genérala de nuevo con \`npm run hash\`.`);
  }
  return hash;
}

/**
 * Comprueba la contraseña de un conductor contra su hash bcrypt.
 * Devuelve false si el usuario no existe o la contraseña no coincide.
 * Lanza ErrorConfiguracion si la variable del hash falta o está mal formada.
 */
export async function verificarCredenciales(
  usuario: string,
  contrasena: string,
  entorno: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const id = esquemaIdConductor.safeParse(usuario);
  if (!id.success) return false;
  const hash = leerHash(id.data, entorno);
  return bcrypt.compare(contrasena, hash);
}
