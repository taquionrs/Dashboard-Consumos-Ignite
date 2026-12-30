import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cronAuth";
import { readChatConfig, sendChatMessage } from "@/lib/chat";
import { hasWindsorCredentials, resolveDateRange } from "@/lib/windsor";
import { semanasCerradas } from "@/lib/proyectadoCore";
import { cargarSemana } from "@/lib/semanaData";
import { mensajesSemanales } from "@/lib/alertaSemanal";

/**
 * Alerta semanal para los líderes, a un espacio de Google Chat propio (GOOGLE_CHAT_WEBHOOK_LIDERES).
 * Cron de vercel.json: lunes 9:00 de Argentina (`0 12 * * 1`). ?dryRun=1 arma el texto sin enviarlo.
 * Sin SSO (ver CRON_PATHS): exige Authorization: Bearer <CRON_SECRET>.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(request: Request) {
  const auth = cronAuthorized(request);
  if (auth === "unconfigured") return NextResponse.json({ error: "CRON_SECRET no está configurada: la ruta queda cerrada." }, { status: 503 });
  if (!auth) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  if (!hasWindsorCredentials()) return NextResponse.json({ error: "Falta WINDSOR_API_KEY." }, { status: 503 });

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  const chat = readChatConfig("GOOGLE_CHAT_WEBHOOK_LIDERES");
  if ("invalid" in chat) return NextResponse.json({ error: chat.invalid }, { status: 503 });
  if (!dryRun && !("url" in chat)) return NextResponse.json({ error: "Falta GOOGLE_CHAT_WEBHOOK_LIDERES: no hay dónde avisar." }, { status: 503 });

  let textos: string[];
  try {
    textos = mensajesSemanales(await cargarSemana(semanasCerradas(resolveDateRange("today", new Date()).dateTo)[0]));
  } catch (err: any) {
    console.error("Alerta semanal:", err?.message || err);
    // Se avisa igual: un lunes sin mensaje parecería que no hay nada para ver.
    textos = ["*Alerta semanal de pauta*\nHoy no se pudieron leer los datos. Revisalos en Pulso: https://dashboard-consumos-ignite.vercel.app/proyectado"];
  }
  if (dryRun || !("url" in chat)) return NextResponse.json({ textos });
  // En orden y de a uno, para que lleguen en secuencia.
  for (const texto of textos) {
    const envio = await sendChatMessage(chat.url, texto);
    if (!envio.ok) return NextResponse.json(envio, { status: 502 });
  }
  return NextResponse.json({ ok: true, mensajes: textos.length });
}
