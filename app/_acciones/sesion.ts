"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { cerrarSesion, crearSesion, verificarCredenciales } from "@/lib/auth";
import { ErrorConfiguracion } from "@/lib/errores";
import { esquemaIdConductor } from "@/lib/esquema";
import { registrarError } from "@/lib/registro";

export interface EstadoLogin {
  error: string | null;
}

const MENSAJE_INCORRECTO = "Usuario o contraseña incorrectos";
const ESPERA_FALLO_MS = 500;

const esquemaLogin = z.object({
  usuario: esquemaIdConductor,
  contrasena: z.string().min(1).max(200),
});

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

export async function iniciarSesion(_estado: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const entrada = esquemaLogin.safeParse({
    usuario: formData.get("usuario"),
    contrasena: formData.get("contrasena"),
  });

  let correcto = false;
  try {
    correcto = entrada.success && (await verificarCredenciales(entrada.data.usuario, entrada.data.contrasena));
  } catch (error) {
    if (error instanceof ErrorConfiguracion) {
      registrarError("Error de configuración al iniciar sesión", error);
      return { error: "El servidor no está bien configurado. Revisa las variables de entorno." };
    }
    throw error;
  }

  if (!correcto || !entrada.success) {
    // Espera artificial para dificultar los ataques de fuerza bruta. Mensaje genérico a propósito.
    await esperar(ESPERA_FALLO_MS);
    return { error: MENSAJE_INCORRECTO };
  }

  try {
    await crearSesion(entrada.data.usuario);
  } catch (error) {
    if (error instanceof ErrorConfiguracion) {
      registrarError("Error de configuración al crear la sesión", error);
      return { error: "El servidor no está bien configurado. Revisa las variables de entorno." };
    }
    throw error;
  }
  redirect("/"); // fuera del try: redirect() funciona lanzando una excepción controlada
}

export async function cerrarSesionAccion(): Promise<void> {
  await cerrarSesion();
  redirect("/login");
}
