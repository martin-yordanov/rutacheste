import { connection } from "next/server";

import { comprobarAlmacen } from "@/lib/estado";

// Runtime Node.js (el predeterminado; con cacheComponents no se puede declarar).
// TODO (fase 2): proteger con la sesión.
export async function GET() {
  await connection(); // siempre en tiempo de petición, nunca prerenderizado
  const estado = await comprobarAlmacen();
  return Response.json(estado, {
    status: estado.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
