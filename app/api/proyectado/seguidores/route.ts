import { NextResponse } from "next/server";
import { hasWindsorCredentials, resolveDateRange } from "@/lib/windsor";
import { fetchOrganico } from "@/lib/windsorOrganic";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { armarSeguidores, semanasCerradas, sumarDias, type SeguidoresRespuesta } from "@/lib/proyectadoCore";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/proyectado/seguidores?desde=AAAA-MM-DD (un lunes) → seguidores totales de cada red y los ganados esa semana y la anterior. */
export async function GET(request: Request) {
  const semanas = semanasCerradas(resolveDateRange("today", new Date()).dateTo);
  const desde = new URL(request.url).searchParams.get("desde") || semanas[0];
  if (!semanas.includes(desde)) return NextResponse.json({ error: "Esa semana no se puede consultar." }, { status: 400, headers: NO_STORE });
  if (!hasWindsorCredentials()) return NextResponse.json({ error: "Sin conexión a Windsor.ai no hay datos para mostrar." }, { status: 503, headers: NO_STORE });

  const semana = (d: string) => ({ dateFrom: d, dateTo: sumarDias(d, 6), today: 7, daysInPeriod: 7 });
  try {
    const result = await cachedWithFallback<SeguidoresRespuesta>({
      key: `proyectado-seguidores:${desde}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const [actual, anterior] = await Promise.all([fetchOrganico(semana(desde)), fetchOrganico(semana(sumarDias(desde, -7)))]);
        if (actual.sinFuente) throw new Error(actual.warnings.join(" | ") || "Windsor.ai no respondió");
        const warnings = [...new Set([...actual.warnings, ...anterior.warnings])];
        return { desde, cuentas: armarSeguidores(actual.cuentas, anterior.cuentas), warnings: warnings.length ? warnings : undefined };
      },
      isClean: (r) => r.cuentas.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => (r.warnings ?? []).join(" | "),
    });
    const body = result.stale ? { ...result.value, warnings: [staleWarning(result.ageMs, result.refreshError)] } : result.value;
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudieron leer los seguidores. ${String(err?.message || err).slice(0, 300)}` }, { status: 502, headers: NO_STORE });
  }
}
