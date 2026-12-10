import { NextRequest } from "next/server";
import { paginaWeb } from "@/lib/web/catalog";
import { fetchEventos } from "@/lib/web/store";

// Eventos nuevos para "Web · Eventos en vivo". El middleware ya exige el permiso "web" (/api/web). Solo lectura.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams;
    const landing = paginaWeb(q.get("landing"))?.slug;
    const since = new Date(q.get("since") || "");
    const minimo = Date.now() - 2 * 86400000;
    const from = Number.isNaN(since.getTime()) || since.getTime() < minimo ? new Date(minimo) : since;
    const events = (await fetchEventos({ from, landing })).slice(-100).reverse();
    return Response.json({ events, ahora: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No se pudieron leer los eventos." }, { status: 502 });
  }
}
