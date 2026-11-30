import { describe, expect, it, vi } from "vitest";

import { ErrorGitHub } from "@/lib/almacen";
import { ErrorDatosInvalidos } from "@/lib/esquema";
import { describirError, ocultarSecretos, registrarError } from "@/lib/registro";

describe("registro de errores sin secretos", () => {
  const token = "github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJ";
  const hash = "$2b$12$" + "a".repeat(53);
  const base64Largo = Buffer.from(hash).toString("base64");

  it("oculta tokens, hashes bcrypt y valores base64 largos", () => {
    const texto = ocultarSecretos(`token=${token} hash=${hash} b64=${base64Largo}`);
    expect(texto).not.toContain(token);
    expect(texto).not.toContain(hash);
    expect(texto).not.toContain(base64Largo);
    expect(texto).toContain("[TOKEN OCULTO]");
    expect(texto).toContain("[HASH OCULTO]");
  });

  it("describe el error sin el objeto completo (ni la causa de Octokit)", () => {
    const causa = Object.assign(new Error("Bad credentials"), {
      status: 401,
      request: { headers: { authorization: `token ${token}` } },
      response: { data: { contenido: "todo data.json" } },
    });
    const error = new ErrorGitHub("GitHub ha rechazado el acceso", 401, { cause: causa });
    const texto = describirError(error);
    expect(texto).toBe("ErrorGitHub (HTTP 401) — GitHub ha rechazado el acceso");
    expect(texto).not.toContain(token);
    expect(texto).not.toContain("data.json");
  });

  it("incluye los detalles de validación y no imprime valores que no son errores", () => {
    expect(describirError(new ErrorDatosInvalidos("Datos no válidos", ["dias.x: mal"]))).toContain("[dias.x: mal]");
    expect(describirError({ GITHUB_TOKEN: token })).toBe("valor lanzado de tipo object");
  });

  it("registrarError usa una sola línea segura", () => {
    const espia = vi.spyOn(console, "error").mockImplementation(() => {});
    registrarError("Prueba", new Error(`fallo con ${token}`));
    expect(espia).toHaveBeenCalledWith("[RutaCheste] Prueba: Error — fallo con [TOKEN OCULTO]");
    espia.mockRestore();
  });
});
