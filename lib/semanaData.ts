import { fetchWindsorRows } from "@/lib/windsorFetch";
import { armarSemana, sumarDias, type FilaDia, type Seguidores, type SemanaRespuesta } from "@/lib/proyectadoCore";

const METRICAS = "date,spend,impressions,clicks";
const PLATAFORMAS = [
  { plataforma: "google", connector: "google_ads", campana: "campaign_name" },
  { plataforma: "meta", connector: "facebook", campana: "campaign" },
  { plataforma: "tiktok", connector: "tiktok", campana: "campaign_name" },
] as const;
// Los mismos campos que usa la vista de anuncios: Windsor rechaza los seguidores mezclados con otras métricas.
const CAMPOS_SEGUIDORES = "account_id,campaign_id,ad_id,instagram_profile_follow,actions_like";

/** Lee de Windsor un período (`dias` = 7 o 1) y el mismo de la semana anterior. La usan la pantalla y la alerta semanal. */
export async function cargarSemana(desde: string, dias = 7): Promise<SemanaRespuesta> {
  const hasta = sumarDias(desde, dias - 1);
  const anteriorDesde = sumarDias(desde, -7);
  const anteriorHasta = sumarDias(anteriorDesde, dias - 1);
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
}
