import { NextResponse } from "next/server";
import { hasWindsorCredentials } from "@/lib/windsor";
import { parseRange } from "@/lib/rangeParam";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { clientePorId } from "@/lib/clientesComunidades";
import { fetchMetaSegmentacion, filtrarSegmentacion, type ConjuntoSegmentado, type SegmentacionResult } from "@/lib/segmentacion";

export const dynamic = "force-dynamic";
export const maxDuration = 90; // ver WINDSOR_TIMEOUT_MS en lib/windsorFetch.ts

/**
 * Segmentación de los conjuntos de anuncios de Meta (lib/segmentacion.ts). SOLO INTERNA: vive bajo /api/cuentas (permiso Cuentas)
 * y no existe una versión bajo /api/compartido, así que ningún link para clientes puede llegar a estos datos.
 *
 *   ?range=<preset> | custom&from=&to=   período (igual que el resto de las rutas)
 *   &cuenta=<id de cuenta publicitaria>  opcional
 *   &cliente=<id de cliente de comunidades>  opcional
 */

export interface SegmentacionResponse {
  source: "windsor" | "mock";
  items: ConjuntoSegmentado[];
  /** Para el ritmo (proyectado vs. ejecutado): día actual y largo del período elegido. */
  periodo?: { today: number; daysInPeriod: number };
  warnings?: string[];
}

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const parsed = parseRange(request);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const sp = new URL(request.url).searchParams;
  const filtro = { cuenta: sp.get("cuenta"), cliente: clientePorId(sp.get("cliente")) };

  if (!hasWindsorCredentials()) {
    const body: SegmentacionResponse = { source: "mock", items: [], warnings: ["Falta conectar Windsor.ai (WINDSOR_API_KEY): sin eso no hay segmentación para mostrar."] };
    return NextResponse.json(body);
  }

  try {
    const result = await cachedWithFallback<SegmentacionResult>({
      key: `segmentacion:meta:${parsed.id}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const r = await fetchMetaSegmentacion(parsed.range);
        if (r.failed) throw new Error(r.warnings.join(" | ") || "Windsor.ai no respondió");
        return r;
      },
      isClean: (r) => r.items.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => r.warnings.join(" | "),
    });
    const warnings = result.stale ? [staleWarning(result.ageMs, result.refreshError)] : result.value.warnings;
    const body: SegmentacionResponse = {
      source: "windsor",
      items: filtrarSegmentacion(result.value.items, filtro),
      periodo: { today: parsed.range.today, daysInPeriod: parsed.range.daysInPeriod },
      warnings: warnings.length ? warnings : undefined,
    };
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudo obtener la segmentación de Meta desde Windsor.ai. ${err?.message || err}` }, { status: 502, headers: NO_STORE });
  }
}
