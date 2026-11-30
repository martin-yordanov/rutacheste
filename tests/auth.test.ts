import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { verificarCredenciales } from "@/lib/credenciales";
import { ErrorConfiguracion } from "@/lib/errores";
import { AUDIENCIA_TOKEN, decodificarSecreto, EMISOR_TOKEN, firmarToken, verificarToken } from "@/lib/token";

const SECRETO = new Uint8Array(32).fill(7);
const OTRO_SECRETO = new Uint8Array(32).fill(9);
const ahora = () => Math.floor(Date.now() / 1000);

describe("tokens de sesión", () => {
  it("firma y verifica un token válido", async () => {
    const token = await firmarToken("ethan", SECRETO);
    expect(await verificarToken(token, SECRETO)).toBe("ethan");
  });

  it("un token caducado devuelve null", async () => {
    const hace31Dias = ahora() - 31 * 24 * 3600;
    const token = await firmarToken("yo", SECRETO, { ahora: hace31Dias });
    expect(await verificarToken(token, SECRETO)).toBeNull();
  });

  it("un token firmado con otro secreto devuelve null", async () => {
    const token = await firmarToken("yo", OTRO_SECRETO);
    expect(await verificarToken(token, SECRETO)).toBeNull();
  });

  it("un token manipulado devuelve null", async () => {
    const [cabecera, , firma] = (await firmarToken("ethan", SECRETO)).split(".");
    const cargaFalsa = Buffer.from(
      JSON.stringify({ sub: "yo", iss: EMISOR_TOKEN, aud: AUDIENCIA_TOKEN, exp: ahora() + 3600 }),
    ).toString("base64url");
    expect(await verificarToken(`${cabecera}.${cargaFalsa}.${firma}`, SECRETO)).toBeNull();
    expect(await verificarToken("esto.no.es-un-token", SECRETO)).toBeNull();
    expect(await verificarToken(undefined, SECRETO)).toBeNull();
  });

  it("un token con sub distinto de yo/ethan devuelve null", async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("david")
      .setIssuer(EMISOR_TOKEN)
      .setAudience(AUDIENCIA_TOKEN)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(SECRETO);
    expect(await verificarToken(token, SECRETO)).toBeNull();
  });

  it("un token con otro emisor o audiencia devuelve null", async () => {
    const base = () =>
      new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("yo").setIssuedAt().setExpirationTime("1h");
    const otroEmisor = await base().setIssuer("otra-app").setAudience(AUDIENCIA_TOKEN).sign(SECRETO);
    const otraAudiencia = await base().setIssuer(EMISOR_TOKEN).setAudience("otra-app").sign(SECRETO);
    expect(await verificarToken(otroEmisor, SECRETO)).toBeNull();
    expect(await verificarToken(otraAudiencia, SECRETO)).toBeNull();
  });

  it("decodificarSecreto exige base64 de al menos 32 bytes", () => {
    expect(decodificarSecreto(Buffer.from(SECRETO).toString("base64"))).toEqual(SECRETO);
    expect(() => decodificarSecreto(undefined)).toThrow(ErrorConfiguracion);
    expect(() => decodificarSecreto("no es base64!")).toThrow(ErrorConfiguracion);
    expect(() => decodificarSecreto(Buffer.alloc(16).toString("base64"))).toThrow(/32 bytes/);
  });
});

describe("verificarCredenciales", () => {
  // Coste 4 para que el test sea rápido; bcrypt.compare usa el coste guardado en el hash.
  const entorno = {
    PASSWORD_HASH_YO: Buffer.from(bcrypt.hashSync("contraseña-de-Martin", 4)).toString("base64"),
    PASSWORD_HASH_ETHAN: Buffer.from(bcrypt.hashSync("otra clave ñ", 4)).toString("base64"),
  };

  it("con la contraseña correcta devuelve true", async () => {
    expect(await verificarCredenciales("yo", "contraseña-de-Martin", entorno)).toBe(true);
    expect(await verificarCredenciales("ethan", "otra clave ñ", entorno)).toBe(true);
  });

  it("con una contraseña incorrecta devuelve false", async () => {
    expect(await verificarCredenciales("yo", "contraseña-de-martin", entorno)).toBe(false);
    expect(await verificarCredenciales("ethan", "contraseña-de-Martin", entorno)).toBe(false);
  });

  it("con un usuario que no es conductor devuelve false", async () => {
    expect(await verificarCredenciales("david", "contraseña-de-Martin", entorno)).toBe(false);
  });

  it("si falta la variable del hash lanza ErrorConfiguracion", async () => {
    await expect(verificarCredenciales("ethan", "x", { PASSWORD_HASH_YO: entorno.PASSWORD_HASH_YO })).rejects.toThrow(
      ErrorConfiguracion,
    );
    await expect(verificarCredenciales("ethan", "x", {})).rejects.toThrow(/PASSWORD_HASH_ETHAN/);
  });

  it("si la variable no es base64 válido lanza ErrorConfiguracion", async () => {
    await expect(verificarCredenciales("yo", "x", { PASSWORD_HASH_YO: "$2b$12$noesbase64" })).rejects.toThrow(
      ErrorConfiguracion,
    );
  });

  it("si la variable es base64 pero no contiene un hash bcrypt lanza ErrorConfiguracion", async () => {
    const PASSWORD_HASH_YO = Buffer.from("hola mundo").toString("base64");
    await expect(verificarCredenciales("yo", "x", { PASSWORD_HASH_YO })).rejects.toThrow(ErrorConfiguracion);
  });
});
