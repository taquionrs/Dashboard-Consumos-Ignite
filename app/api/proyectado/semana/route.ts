import { NextResponse } from "next/server";
import { cargarSemana } from "@/lib/semanaData";
import { hasWindsorCredentials, resolveDateRange } from "@/lib/windsor";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { diasCerrados, semanasCerradas, type SemanaRespuesta } from "@/lib/proyectadoCore";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const NO_STORE = { "Cache-Control": "no-store" };
/** GET /api/proyectado/semana?desde=AAAA-MM-DD (un lunes) → esa semana contra la anterior; ?dia=AAAA-MM-DD → ese día contra el mismo de la semana anterior. */
export async function GET(request: Request) {
  const hoy = resolveDateRange("today", new Date()).dateTo;
  const semanas = semanasCerradas(hoy);
  const params = new URL(request.url).searchParams;
  const dia = params.get("dia");
  const dias = dia ? 1 : 7;
  const desde = dia || params.get("desde") || semanas[0];
  if (!(dia ? diasCerrados(hoy) : semanas).includes(desde)) return NextResponse.json({ error: dia ? "Ese día no se puede consultar." : "Esa semana no se puede consultar." }, { status: 400, headers: NO_STORE });
  if (!hasWindsorCredentials()) return NextResponse.json({ error: "Sin conexión a Windsor.ai no hay datos para mostrar." }, { status: 503, headers: NO_STORE });

  try {
    const result = await cachedWithFallback<SemanaRespuesta>({
      key: `proyectado-semana:${desde}:${dias}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: () => cargarSemana(desde, dias),
      isClean: (r) => r.clientes.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => (r.warnings ?? []).join(" | "),
    });
    const body = result.stale ? { ...result.value, warnings: [staleWarning(result.ageMs, result.refreshError)] } : result.value;
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudo armar la semana. ${err?.message || err}` }, { status: 502, headers: NO_STORE });
  }
}
