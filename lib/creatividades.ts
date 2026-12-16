import { fetchWindsorRows } from "./windsorFetch";
import { campanaEsDeCliente, type ClienteComunidad } from "./clientesComunidades";
import { normAccountId } from "./matchKeys";
import type { ResolvedDateRange } from "./windsor";

/**
 * Análisis de creatividades de Meta: una fila por anuncio con su miniatura, el conjunto de anuncios al que pertenece y las métricas de
 * resultado (gasto, valor de compras, compras, CTR, CPC y frecuencia). Es la tabla del tablero de Looker «Análisis de creatividades»,
 * ahora dentro de Pulso (Cuentas y Medios → Anuncios).
 *
 * Campos de Windsor (connector "facebook"), verificados contra el catálogo público connectors.windsor.ai/facebook/fields el 2026-12-11:
 * - adset_id / adset_name: conjunto de anuncios.
 * - ad_effective_status: estado real del anuncio (ACTIVE = entregando ahora; si el conjunto o la campaña están en pausa, ya no es ACTIVE).
 * - ad_created_time: cuándo se creó el anuncio (su fecha de implementación).
 * - thumbnail_url: miniatura del creativo (firmada por el CDN de Facebook, vence: se pide fresca en cada consulta).
 * - actions_offsite_conversion_fb_pixel_purchase = «Website Purchases» (compras en el sitio, por el pixel).
 * - action_values_purchase = «Action Values Purchase» (valor de las compras), como el tablero de Looker.
 * - reach / frequency: sin `date` en la consulta, Windsor devuelve el período entero por anuncio, así que el alcance y la frecuencia
 *   son los del período (no una suma de días).
 *
 * Sin `date` en los campos, cada anuncio llega agregado; igual se suma por si Windsor devolviera más de una fila por anuncio.
 */

const CONNECTOR = "facebook";
const BASE_FIELDS = "account_id,account_name,campaign_id,campaign,adset_id,adset_name,ad_id,ad_name,thumbnail_url,ad_effective_status,ad_created_time,spend,impressions,clicks,reach,frequency";
const BASE_FIELDS_MINIMOS = BASE_FIELDS.replace("ad_effective_status,ad_created_time,", "");
const COMPRAS_FIELDS = "actions_offsite_conversion_fb_pixel_purchase,action_values_purchase";
// Video (capa aparte y no crítica: si Windsor la rechaza, la tabla sale igual sin Hook ni Hold). Campos del catálogo público de Windsor
// (connectors.windsor.ai/facebook/fields, 2026-12-16): actions_video_view = «3-Second Video Plays»; video_thruplay_watched_actions_video_view = «ThruPlay actions».
const VIDEO_FIELDS = "account_id,ad_id,actions_video_view,video_thruplay_watched_actions_video_view";

/** Cortes de referencia del reporte de pauta de El Enjambre (dic. 2026): hook 30 %, hold 20 %. */
export const HOOK_CORTE = 30;
export const HOLD_CORTE = 20;
/** Con menos impresiones que esto, el hook y el hold son ruido y no se diagnostica. */
export const IMPRESIONES_MINIMAS_DIAGNOSTICO = 1000;

export interface Creatividad {
  accountId: string;
  accountName: string;
  campaignId: string;
  campaignName: string;
  adsetId: string;
  adsetName: string;
  adId: string;
  adName: string;
  thumbnailUrl?: string;
  /** true = el anuncio está activo y entregando ahora. undefined = Windsor no informó el estado (no se filtra). */
  activa?: boolean;
  /** Cuándo se creó el anuncio (ISO). undefined si Windsor no lo informó. */
  creadaEl?: string;
  spend: number;
  impressions: number;
  clicks: number;
  /** Compras en el sitio. undefined = Windsor no trajo la métrica (no se inventa un 0). */
  compras?: number;
  /** Valor de las compras, en la moneda de la cuenta. undefined = Windsor no trajo la métrica. */
  valorCompras?: number;
  /** %, 0-100. */
  ctr: number;
  /** Costo por clic; 0 si no hubo clics. */
  cpc: number;
  /** Impresiones por persona alcanzada; 0 si Windsor no informó alcance. */
  frecuencia: number;
  /** Valor de compras ÷ gasto; undefined si no hay valor de compras o no hubo gasto. */
  roas?: number;
  /** Reproducciones de 3 segundos (solo anuncios de video). */
  plays3s?: number;
  /** ThruPlays: vistos hasta los 15 segundos (o completos si duran menos). */
  thruplays?: number;
  /** Hook rate, %: reproducciones de 3 s ÷ impresiones. Mide la apertura. undefined si no es video. */
  hook?: number;
  /** Hold rate, %: ThruPlays ÷ reproducciones de 3 s. Mide si el desarrollo retiene. undefined si no es video. */
  hold?: number;
}

export type DiagnosticoVideo = { tono: "bien" | "reeditar" | "apertura" | "pausar" | "poco"; texto: string };

/** Qué hacer con un video según su hook y su hold (misma lectura que el reporte de pauta). */
export function diagnosticoVideo(c: Pick<Creatividad, "hook" | "hold" | "impressions">): DiagnosticoVideo | null {
  if (c.hook === undefined || c.hold === undefined) return null;
  if (c.impressions < IMPRESIONES_MINIMAS_DIAGNOSTICO) return { tono: "poco", texto: "Pocas impresiones para opinar" };
  const hookAlto = c.hook >= HOOK_CORTE;
  const holdAlto = c.hold >= HOLD_CORTE;
  if (hookAlto && holdAlto) return { tono: "bien", texto: "Funciona: escalar y usar de modelo" };
  if (hookAlto) return { tono: "reeditar", texto: "Reeditar el desarrollo: acortar y mostrar el punto antes" };
  if (holdAlto) return { tono: "apertura", texto: "Cambiar solo la apertura (primeros 3 s)" };
  return { tono: "pausar", texto: "Hook y hold bajos: pausar" };
}

/** Suma las filas de video por anuncio y calcula hook y hold. Los anuncios sin reproducciones (imágenes) quedan sin esos datos. */
export function fusionarVideo(items: Creatividad[], rows: any[]): Creatividad[] {
  const porAnuncio = new Map<string, { plays: number; thru: number }>();
  for (const r of rows) {
    const key = `${String(r.account_id ?? "")}:${String(r.ad_id ?? "")}`;
    const a = porAnuncio.get(key) ?? { plays: 0, thru: 0 };
    a.plays += num(r.actions_video_view);
    a.thru += num(r.video_thruplay_watched_actions_video_view);
    porAnuncio.set(key, a);
  }
  return items.map((c) => {
    const v = porAnuncio.get(`${c.accountId}:${c.adId}`);
    if (!v || v.plays <= 0) return c;
    return { ...c, plays3s: v.plays, thruplays: v.thru, hook: c.impressions > 0 ? (v.plays / c.impressions) * 100 : undefined, hold: (v.thru / v.plays) * 100 };
  });
}

interface Acum {
  base: Omit<Creatividad, "spend" | "impressions" | "clicks" | "compras" | "valorCompras" | "ctr" | "cpc" | "frecuencia" | "roas">;
  spend: number;
  impressions: number;
  clicks: number;
  reach: number;
  frecPonderada: number;
  frecPeso: number;
  compras: number;
  valor: number;
  hayCompras: boolean;
}

const num = (v: unknown) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const fechaIso = (v: unknown): string | undefined => {
  if (!v) return undefined;
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
};

/** true si el estado efectivo es ACTIVE; false con cualquier otro estado (pausado, archivado, conjunto o campaña en pausa…); undefined si no vino. */
const estadoActivo = (v: unknown): boolean | undefined => {
  const s = String(v ?? "").trim();
  return s ? s.toUpperCase() === "ACTIVE" : undefined;
};

/** Agrega las filas de Windsor por anuncio y calcula las métricas derivadas. Solo anuncios con gasto; los más nuevos primero (por fecha de creación) y, sin fecha, de más a menos gastado. */
export function agruparCreatividades(rows: any[], conCompras: boolean): Creatividad[] {
  const porAnuncio = new Map<string, Acum>();
  for (const row of rows) {
    const accountId = String(row.account_id ?? "");
    const adId = String(row.ad_id ?? "");
    if (!accountId || !adId) continue;
    const key = `${accountId}:${adId}`;
    let a = porAnuncio.get(key);
    if (!a) {
      a = {
        base: {
          accountId,
          accountName: String(row.account_name ?? accountId),
          campaignId: String(row.campaign_id ?? ""),
          campaignName: String(row.campaign ?? "").trim(),
          adsetId: String(row.adset_id ?? ""),
          adsetName: String(row.adset_name ?? "").trim(),
          adId,
          adName: String(row.ad_name ?? adId).trim(),
          thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : undefined,
          creadaEl: fechaIso(row.ad_created_time),
          activa: estadoActivo(row.ad_effective_status),
        },
        spend: 0,
        impressions: 0,
        clicks: 0,
        reach: 0,
        frecPonderada: 0,
        frecPeso: 0,
        compras: 0,
        valor: 0,
        hayCompras: false,
      };
      porAnuncio.set(key, a);
    }
    if (!a.base.thumbnailUrl && row.thumbnail_url) a.base.thumbnailUrl = String(row.thumbnail_url);
    const act = estadoActivo(row.ad_effective_status);
    if (act !== undefined) a.base.activa = (a.base.activa ?? false) || act;
    if (!a.base.creadaEl) a.base.creadaEl = fechaIso(row.ad_created_time);
    const imp = num(row.impressions);
    a.spend += num(row.spend);
    a.impressions += imp;
    a.clicks += num(row.clicks);
    a.reach += num(row.reach);
    const f = num(row.frequency);
    if (f > 0 && imp > 0) {
      a.frecPonderada += f * imp;
      a.frecPeso += imp;
    }
    if (conCompras) {
      a.hayCompras = true;
      a.compras += num(row.actions_offsite_conversion_fb_pixel_purchase);
      a.valor += num(row.action_values_purchase);
    }
  }

  return [...porAnuncio.values()]
    .filter((a) => a.spend > 0)
    .map((a): Creatividad => {
      const frecuencia = a.frecPeso > 0 ? a.frecPonderada / a.frecPeso : a.reach > 0 ? a.impressions / a.reach : 0;
      return {
        ...a.base,
        spend: a.spend,
        impressions: a.impressions,
        clicks: a.clicks,
        compras: a.hayCompras ? a.compras : undefined,
        valorCompras: a.hayCompras ? a.valor : undefined,
        ctr: a.impressions > 0 ? (a.clicks / a.impressions) * 100 : 0,
        cpc: a.clicks > 0 ? a.spend / a.clicks : 0,
        frecuencia,
        roas: a.hayCompras && a.valor > 0 && a.spend > 0 ? a.valor / a.spend : undefined,
      };
    })
    .sort((x, y) => (y.creadaEl ? Date.parse(y.creadaEl) : 0) - (x.creadaEl ? Date.parse(x.creadaEl) : 0) || y.spend - x.spend);
}

/** Creatividades de una cuenta publicitaria (solo dígitos) o de las campañas de un cliente de comunidades; sin filtro, todas. */
export function filtrarCreatividades(items: Creatividad[], f: { cuenta?: string | null; cliente?: ClienteComunidad | null }): Creatividad[] {
  if (f.cliente) return items.filter((c) => campanaEsDeCliente(c, f.cliente!));
  const cuenta = normAccountId(f.cuenta);
  return cuenta ? items.filter((c) => normAccountId(c.accountId) === cuenta) : items;
}

export interface CreatividadesResult {
  items: Creatividad[];
  warnings: string[];
  failed?: boolean;
}

/** Suma Hook y Hold a las creatividades. Si Windsor no trae el video, se devuelven tal cual y se avisa. */
async function conVideo(r: CreatividadesResult, range: ResolvedDateRange): Promise<CreatividadesResult> {
  if (r.items.length === 0) return r;
  try {
    const rows = await fetchWindsorRows(CONNECTOR, VIDEO_FIELDS, range.dateFrom, range.dateTo);
    return { ...r, items: fusionarVideo(r.items, rows) };
  } catch (err: any) {
    return { ...r, warnings: [...r.warnings, `Windsor.ai (Meta Ads, video): no se pudieron traer las reproducciones: Hook rate y Hold rate no están por ahora. Detalle: ${String(err?.message || err).slice(0, 200)}`] };
  }
}

export async function fetchMetaCreatividades(range: ResolvedDateRange): Promise<CreatividadesResult> {
  return conVideo(await fetchMetaCreatividadesBase(range), range);
}

async function fetchMetaCreatividadesBase(range: ResolvedDateRange): Promise<CreatividadesResult> {
  const warnings: string[] = [];
  if (!process.env.WINDSOR_API_KEY) return { items: [], warnings };
  try {
    const rows = await fetchWindsorRows(CONNECTOR, `${BASE_FIELDS},${COMPRAS_FIELDS}`, range.dateFrom, range.dateTo);
    return { items: agruparCreatividades(rows, true), warnings };
  } catch (err: any) {
    const mensaje = String(err?.message || err);
    // Windsor rechazó algún campo (HTTP 4xx): se reintenta con lo básico para no perder el resto de la tabla, y se avisa.
    if (/^HTTP 4\d\d/.test(mensaje)) {
      try {
        const rows = await fetchWindsorRows(CONNECTOR, BASE_FIELDS_MINIMOS, range.dateFrom, range.dateTo);
        warnings.push(`Windsor.ai (Meta Ads, creatividades): no aceptó alguno de los campos de compras, estado o fecha del anuncio: esas columnas y el filtro «Solo con actividad» no están por ahora. Detalle: ${mensaje.slice(0, 200)}`);
        return { items: agruparCreatividades(rows, false), warnings };
      } catch (err2: any) {
        warnings.push(`Windsor.ai (Meta Ads, creatividades): falló la consulta. Detalle: ${String(err2?.message || err2).slice(0, 300)}`);
        return { items: [], warnings, failed: true };
      }
    }
    warnings.push(`Windsor.ai (Meta Ads, creatividades): falló la consulta. Detalle: ${mensaje.slice(0, 300)}`);
    return { items: [], warnings, failed: true };
  }
}

