import { NextResponse } from "next/server";
import { fetchWindsorRows } from "@/lib/windsorFetch";
import { hasWindsorCredentials, resolveDateRange } from "@/lib/windsor";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { armarSemana, diasCerrados, semanasCerradas, sumarDias, type FilaDia, type Seguidores, type SemanaRespuesta } from "@/lib/proyectadoCore";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const NO_STORE = { "Cache-Control": "no-store" };
const METRICAS = "date,spend,impressions,clicks";
const PLATAFORMAS = [
  { plataforma: "google", connector: "google_ads", campana: "campaign_name" },
  { plataforma: "meta", connector: "facebook", campana: "campaign" },
  { plataforma: "tiktok", connector: "tiktok", campana: "campaign_name" },
] as const;
// Los mismos campos que usa la vista de anuncios: Windsor rechaza los seguidores mezclados con otras métricas.
const CAMPOS_SEGUIDORES = "account_id,campaign_id,ad_id,instagram_profile_follow,actions_like";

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

  const hasta = sumarDias(desde, dias - 1);
  const anteriorDesde = sumarDias(desde, -7);
  const anteriorHasta = sumarDias(anteriorDesde, dias - 1);
  try {
    const result = await cachedWithFallback<SemanaRespuesta>({
      key: `proyectado-semana:${desde}:${dias}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const porPlataforma = await Promise.all(
          PLATAFORMAS.map(async (p) => {
            const filas = await fetchWindsorRows(p.connector, `account_id,account_name,campaign_id,${p.campana},${METRICAS}`, anteriorDesde, hasta);
            return filas.map((r: any) => ({
              plataforma: p.plataforma, campaignId: String(r.campaign_id ?? ""), accountId: String(r.account_id ?? ""),
              accountName: String(r.account_name ?? r.account_id ?? ""), campaignName: String(r[p.campana] ?? r.campaign_id ?? "").trim(),
              date: String(r.date ?? "").slice(0, 10), spend: Number(r.spend ?? 0), impressions: Number(r.impressions ?? 0), clicks: Number(r.clicks ?? 0),
            }));
          }),
        );
        const filas: FilaDia[] = porPlataforma.flat();
        const campanaMeta = new Map(porPlataforma[1].map((f) => [f.campaignId, f]));
        const warnings: string[] = [];
        let seguidores: Seguidores[] | null = null;
        try {
          const [actual, anterior] = await Promise.all([
            fetchWindsorRows("facebook", CAMPOS_SEGUIDORES, desde, hasta),
            fetchWindsorRows("facebook", CAMPOS_SEGUIDORES, anteriorDesde, anteriorHasta),
          ]);
          const leer = (rows: any[], semana: Seguidores["semana"]) =>
            rows.flatMap((r: any) => {
              const c = campanaMeta.get(String(r.campaign_id ?? ""));
              const cantidad = Number(r.instagram_profile_follow ?? 0) + Number(r.actions_like ?? 0);
              return c && cantidad ? [{ accountId: c.accountId, campaignName: c.campaignName, semana, cantidad }] : [];
            });
          seguidores = [...leer(actual, "actual"), ...leer(anterior, "anterior")];
        } catch (err: any) {
          warnings.push(`No se pudieron consultar los seguidores de Meta. Detalle: ${err?.message || err}`);
        }
        return { desde, hasta, anteriorDesde, anteriorHasta, clientes: armarSemana(filas, seguidores, desde, dias), warnings: warnings.length ? warnings : undefined };
      },
      isClean: (r) => r.clientes.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => (r.warnings ?? []).join(" | "),
    });
    const body = result.stale ? { ...result.value, warnings: [staleWarning(result.ageMs, result.refreshError)] } : result.value;
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudo armar la semana. ${err?.message || err}` }, { status: 502, headers: NO_STORE });
  }
}
