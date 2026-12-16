import { NextResponse } from "next/server";
import { CABECERA_INTERNA, firmarRespuesta, leerPedido } from "@/lib/accesoPuente";
import { consultarCentral } from "@/lib/equipo";

// Node a propósito: acá se abre la conexión de Postgres que el middleware (Edge) no puede abrir.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15; // la espera de la base (lib/equipo.ts) y, una vez por hora, la siembra

/**
 * POST /api/interno/acceso — por acá el middleware le pregunta a la base central «equipo» si una cuenta entra a Pulso.
 *
 * No es para personas ni para otros sistemas: el login la deja pasar sin sesión (INTERNAL_ACCESS_PATH en lib/access.ts) y por eso se
 * protege sola. El pedido trae, en la cabecera `x-pulso-interno`, una firma de medio minuto que solo puede hacer el middleware de este
 * mismo Pulso (sale de SESSION_SECRET, ver lib/accesoPuente.ts); el mail por el que se pregunta va adentro de la firma, no suelto. Sin
 * firma válida responde 401 y no toca la base.
 *
 * Responde `{ respuesta }`: lo que dijo la central (o que no respondió), firmado y atado al pedido. Lo guardado en Upstash, la marca
 * y la siembra los resuelve consultarCentral (lib/equipo.ts).
 */
export async function POST(request: Request) {
  const sinGuardar = { "Cache-Control": "no-store" };
  const pedido = await leerPedido(request.headers.get(CABECERA_INTERNA));
  if (!pedido) return NextResponse.json({ error: "Pedido sin firma válida." }, { status: 401, headers: sinGuardar });
  const respuesta = await firmarRespuesta(pedido, await consultarCentral(pedido.mail));
  return NextResponse.json({ respuesta }, { headers: sinGuardar });
}
