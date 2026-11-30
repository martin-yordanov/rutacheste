"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { type EstadoLogin, iniciarSesion } from "@/app/_acciones/sesion";

const USUARIOS = [
  { id: "yo", nombre: "Martin" },
  { id: "ethan", nombre: "Ethan" },
] as const;

const estadoInicial: EstadoLogin = { error: null };

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, estadoInicial);
  // Controlado para que React no lo resetee tras un intento fallido.
  const [usuario, setUsuario] = useState<string>("");
  const [mostrar, setMostrar] = useState(false);
  const contrasenaRef = useRef<HTMLInputElement>(null);

  // Tras un error, el foco vuelve a la contraseña para reintentar rápido.
  useEffect(() => {
    if (estado.error) contrasenaRef.current?.focus();
  }, [estado]);

  return (
    <form action={accion} className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">¿Quién eres?</legend>
        <div className="grid grid-cols-2 gap-3">
          {USUARIOS.map((u) => (
            <label
              key={u.id}
              className="flex cursor-pointer items-center justify-center rounded-2xl border-2 border-zinc-300 px-4 py-6 text-lg font-semibold transition-colors hover:border-teal-500 has-checked:border-teal-700 has-checked:bg-teal-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600 dark:border-zinc-700"
            >
              <input
                type="radio"
                name="usuario"
                value={u.id}
                checked={usuario === u.id}
                onChange={() => setUsuario(u.id)}
                required
                className="sr-only"
              />
              {u.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="contrasena" className="mb-2 block text-sm font-medium">
          Contraseña
        </label>
        <div className="relative">
          <input
            ref={contrasenaRef}
            id="contrasena"
            name="contrasena"
            type={mostrar ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={estado.error ? true : undefined}
            aria-describedby={estado.error ? "error-login" : undefined}
            className="w-full rounded-xl border border-zinc-300 bg-white py-3 pr-24 pl-4 text-base focus:border-teal-600 focus:outline-2 focus:outline-teal-600 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            type="button"
            onClick={() => setMostrar((m) => !m)}
            aria-controls="contrasena"
            aria-pressed={mostrar}
            className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-medium text-teal-800 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-teal-300 dark:hover:bg-zinc-800"
          >
            {mostrar ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      </div>

      {estado.error && (
        <p
          id="error-login"
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        aria-busy={enviando}
        className="rounded-xl bg-teal-700 px-4 py-4 text-lg font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
