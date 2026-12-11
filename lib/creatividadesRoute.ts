import { NextResponse } from "next/server";
import { hasWindsorCredentials } from "./windsor";
import { parseRange } from "./rangeParam";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "./cache";
import { clientePorId } from "./clientesComunidades";
import { fetchMetaCreatividades, filtrarCreatividades, type Creatividad, type CreatividadesResult } from "./creatividades";

/**
 * Respuesta de «Análisis de creatividades». Dos rutas la usan, cada una bajo el permiso de su pantalla (el permiso se decide por la ruta,
 * ver requiredAccess en lib/access.ts): /api/ads/creatividades (Medios → Anuncios) y /api/cuentas/creatividades (Cuentas).
 *
 *   ?range=<preset> | custom&from=&to=   período (igual que el resto de las rutas)
 *   &cuenta=<id de cuenta publicitaria>  opcional: solo esa cuenta
 *   &cliente=<id de cliente de comunidades>  opcional: solo las campañas de ese cliente
 *
 * Se cachea el período entero (todas las cuentas); el filtro se aplica después.
 */

export interface CreatividadesResponse {
  source: "windsor" | "mock";
  items: Creatividad[];
  warnings?: string[];
}

export async function respuestaCreatividades(request: Request): Promise<Response> {
  const parsed = parseRange(request);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const sp = new URL(request.url).searchParams;
  const cliente = clientePorId(sp.get("cliente"));
  const filtro = { cuenta: sp.get("cuenta"), cliente };

  if (!hasWindsorCredentials()) {
    const body: CreatividadesResponse = { source: "mock", items: [], warnings: ["Falta conectar Windsor.ai (WINDSOR_API_KEY): sin eso no hay creatividades para mostrar."] };
    return NextResponse.json(body);
  }

  try {
    const result = await cachedWithFallback<CreatividadesResult>({
      key: `creatividades:meta:${parsed.id}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const r = await fetchMetaCreatividades(parsed.range);
        if (r.failed) throw new Error(r.warnings.join(" | ") || "Windsor.ai no respondió");
        return r;
      },
      isClean: (r) => r.items.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => r.warnings.join(" | "),
    });
    const warnings = result.stale ? [staleWarning(result.ageMs, result.refreshError)] : result.value.warnings;
    const body: CreatividadesResponse = { source: "windsor", items: filtrarCreatividades(result.value.items, filtro), warnings: warnings.length ? warnings : undefined };
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudieron obtener las creatividades de Meta desde Windsor.ai. ${err?.message || err}` }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
