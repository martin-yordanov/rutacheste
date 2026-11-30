import { type NextRequest, NextResponse } from "next/server";

import { decodificarSecreto, verificarToken } from "@/lib/token";

/**
 * Primera barrera de autenticación (Next 16: proxy.ts sustituye a middleware.ts).
 * NO es suficiente por sí sola: cada ruta API y cada Server Action vuelve a comprobar la sesión
 * con obtenerSesion() (lib/auth.ts).
 */

// Mismo nombre que NOMBRE_COOKIE_SESION en lib/auth.ts (no se importa porque auth.ts usa next/headers).
const NOMBRE_COOKIE_SESION = "rutacheste_sesion";

async function haySesionValida(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(NOMBRE_COOKIE_SESION)?.value;
  if (!token) return false;
  try {
    return (await verificarToken(token, decodificarSecreto(process.env.AUTH_SECRET))) !== null;
  } catch {
    return false; // AUTH_SECRET ausente o mal formado: se trata como sin sesión
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const conSesion = await haySesionValida(request);

  if (pathname === "/login") {
    return conSesion ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  if (conSesion) return NextResponse.next();

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "No has iniciado sesión" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: [
    /*
     * Todas las rutas excepto los recursos públicos (no contienen datos):
     * - _next/static, _next/image (recursos estáticos de Next)
     * - favicon.ico, icon.svg, apple-icon.png e iconos/ (iconos de la app)
     * - manifest.webmanifest y robots.txt (el móvil y los buscadores los piden sin sesión)
     */
    "/((?!_next/static|_next/image|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$|iconos/|manifest\\.webmanifest$|robots\\.txt$).*)",
  ],
};
