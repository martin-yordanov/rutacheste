import { obtenerSesion } from "@/lib/auth";
import { comprobarAlmacen } from "@/lib/estado";

// Runtime Node.js (el predeterminado; con cacheComponents no se puede declarar).
export async function GET() {
  // Defensa en profundidad: el proxy ya filtra, pero cada ruta comprueba la sesión por sí misma.
  // cookies() también hace que la ruta se ejecute siempre en tiempo de petición.
  const sesion = await obtenerSesion();
  if (!sesion) {
    return Response.json({ ok: false, error: "No has iniciado sesión" }, { status: 401 });
  }

  const estado = await comprobarAlmacen();
  return Response.json(estado, {
    status: estado.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
