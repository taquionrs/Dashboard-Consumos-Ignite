import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth";
import { hasWindsorCredentials } from "@/lib/windsor";
import { parseRange } from "@/lib/rangeParam";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { fetchOrganico, type OrganicoResult } from "@/lib/windsorOrganic";

export const dynamic = "force-dynamic";
export const maxDuration = 90; // ver WINDSOR_TIMEOUT_MS en lib/windsorFetch.ts

/**
 * Orgánico de Instagram, Facebook y TikTok para la vista Cuentas (pantalla /cuentas). Lo usa quien tiene la página
 * Finanzas: lo exige middleware.ts y se vuelve a verificar acá.
 *
 * GET ?range=…[&from=…&to=…]
 *   → { cuentas, posts, fuentes, warnings, sinFuente, actualizadoEn, periodo }
 *     `fuentes` dice por red (Instagram, Facebook, TikTok) si respondió, si falta conectarla en Windsor (con el link) o si falló.
 *     Las métricas por cuenta (seguidores, alcance, vistas, interacciones) y las publicaciones del período,
 *     con las de más interacciones primero. Va aparte de /api/cuentas para que una falla del orgánico no
 *     tire abajo la pauta. Nunca devuelve datos de ejemplo.
 *
 * Es lo más cerca de «en tiempo real» que permite Windsor: se vuelve a consultar cada 5 minutos como el resto
 * de Pulso. Meta consolida algunas métricas orgánicas (alcance y vistas) con demora de hasta un día.
 */

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  if (!readSession(request.headers).pages.includes("finanzas")) {
    return NextResponse.json({ error: "Esta pantalla es para quien tiene la página Finanzas." }, { status: 403, headers: NO_STORE });
  }
  const parsed = parseRange(request);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const periodo = { desde: parsed.range.dateFrom, hasta: parsed.range.dateTo };
  if (!hasWindsorCredentials()) {
    return NextResponse.json({ error: "Falta conectar Windsor.ai (WINDSOR_API_KEY): sin eso no hay orgánico para mostrar.", periodo }, { status: 503, headers: NO_STORE });
  }

  try {
    const result = await cachedWithFallback<OrganicoResult>({
      key: `cuentas:organico:${parsed.id}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const r = await fetchOrganico(parsed.range);
        if (r.sinFuente) throw new Error(r.warnings.join(" | ") || "Windsor.ai no respondió");
        return r;
      },
      isClean: (r) => r.cuentas.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => r.warnings.join(" | "),
    });
    const warnings = [...result.value.warnings];
    if (result.stale) warnings.push(staleWarning(result.ageMs, result.refreshError));
    return NextResponse.json(
      { ...result.value, warnings, periodo, actualizadoEn: new Date(Date.now() - result.ageMs).toISOString() },
      { headers: NO_STORE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: `No se pudo leer el orgánico en Windsor.ai. ¿Están conectados Instagram, Facebook (páginas) y TikTok como fuentes? Detalle: ${String(err?.message || err).slice(0, 400)}`, periodo },
      { status: 502, headers: NO_STORE }
    );
  }
}
