import { NextResponse } from "next/server";
import { readSession, veVistaGeneral } from "@/lib/access";
import { fetchCrmConCache, guiaVista, marcarGuiaVista } from "@/lib/crm";
import { esSlugCliente, esUuid, parseEmbudo, parseEventos, parseSemaforo, parseVideo, RECURSOS_CRM, validarRango, type RecursoCrm } from "@/lib/crmCore";

export const dynamic = "force-dynamic";

/**
 * Vista general: COPIA DE LECTURA del CRM de Comunidades (pantalla /crm). La ve todo perfil menos Finanzas (lo exige middleware.ts y se vuelve
 * a verificar acá). Pulso no calcula el resumen: se lo pide al CRM (lib/crm.ts) y lo guarda 10 minutos en Redis.
 *
 * GET ?recurso=semaforo                                  → todos los clientes con sus alertas rojas y amarillas
 * GET ?recurso=video&cliente=<slug>&desde=…&hasta=…[&comunidad=<uuid>]  → video por anuncio (con Hook y Hold ya calculados)
 * GET ?recurso=embudo&cliente=<slug>&desde=…&hasta=…     → pasos del embudo del cliente
 * GET ?recurso=eventos&cliente=<slug>&desde=…&hasta=…    → eventos de landings del cliente
 * GET ?recurso=guia                                      → { vista } si esta persona ya vio la guía de primer uso
 * POST { recurso: "guia" }                               → marca la guía como vista (por persona, no por navegador)
 *
 * Responde { data, warning?, copiaDe: "CRM", actualizadoAl, ultimoDiaMeta }. Si el CRM no contesta, `data` es null y `warning` dice por qué.
 */

const NO_STORE = { "Cache-Control": "no-store" };

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

function prohibido(request: Request) {
  return veVistaGeneral(readSession(request.headers)) ? null : json({ error: "Tu perfil no usa la Vista general." }, 403);
}

export async function GET(request: Request) {
  const no = prohibido(request);
  if (no) return no;
  const sp = new URL(request.url).searchParams;
  const recurso = sp.get("recurso") || "";

  if (recurso === "guia") {
    return json({ vista: await guiaVista(readSession(request.headers).email) });
  }
  if (!(RECURSOS_CRM as readonly string[]).includes(recurso)) return json({ error: "Recurso desconocido." }, 400);
  const r = recurso as RecursoCrm;

  if (r === "semaforo") {
    const res = await fetchCrmConCache("semaforo", {});
    return json({ data: res.data ? parseSemaforo(res.data.datos) : null, warning: res.warning, copiaDe: "CRM", actualizadoAl: res.data?.actualizadoAl ?? null, ultimoDiaMeta: res.data?.ultimoDiaMeta ?? null });
  }

  const cliente = sp.get("cliente");
  if (!esSlugCliente(cliente)) return json({ error: "Falta elegir un cliente." }, 400);
  const rango = validarRango(sp.get("desde"), sp.get("hasta"));
  if (!rango.ok) return json({ error: rango.error }, 400);
  const comunidad = sp.get("comunidad");
  if (comunidad && !esUuid(comunidad)) return json({ error: "La comunidad no es válida." }, 400);

  const res = await fetchCrmConCache(r, { cliente, desde: rango.desde, hasta: rango.hasta, comunidad: r === "video" ? comunidad || undefined : undefined });
  const datos = res.data?.datos ?? null;
  const data = datos === null ? null : r === "video" ? parseVideo(datos) : r === "embudo" ? parseEmbudo(datos) : parseEventos(datos);
  return json({ data, warning: res.warning, copiaDe: "CRM", actualizadoAl: res.data?.actualizadoAl ?? null, ultimoDiaMeta: res.data?.ultimoDiaMeta ?? null });
}

export async function POST(request: Request) {
  const no = prohibido(request);
  if (no) return no;
  const body = await request.json().catch(() => null);
  if (!body || body.recurso !== "guia") return json({ error: "Pedido desconocido." }, 400);
  const ok = await marcarGuiaVista(readSession(request.headers).email);
  return json({ ok });
}
