import { fetchWindsorRows } from "./windsorFetch";
import { campanaEsDeCliente, type ClienteComunidad } from "./clientesComunidades";
import { normAccountId } from "./matchKeys";
import { resolverPresupuesto, type PresupuestoMeta } from "./segmentacionPresupuesto";
import type { ResolvedDateRange } from "./windsor";

/**
 * Segmentación de los anuncios de Meta (uso INTERNO: Cuentas → Segmentación; nunca va en el link que se comparte con clientes).
 * Una fila por conjunto de anuncios con lo que está configurado en Meta: edad, género, ubicaciones, intereses, audiencias y dónde se muestra.
 *
 * Campo de Windsor (connector "facebook"): `adset_targeting` = «Ad Set Targeting Spec», el JSON completo de segmentación del conjunto
 * (verificado en el catálogo público connectors.windsor.ai/facebook/fields el 2026-12-14). Viene como texto JSON; si viniera ya como
 * objeto también se acepta. Es el formato de la API de Meta (age_min, genders, geo_locations, flexible_spec, custom_audiences,
 * publisher_platforms…): se lee de forma tolerante, lo que falte simplemente no se muestra.
 *
 * Otras redes: Windsor no expone la segmentación configurada de TikTok ni de Google (solo cortes de lo ya entregado, que no es lo mismo),
 * por eso por ahora esta sección es solo de Meta.
 */

const CONNECTOR = "facebook";
const FIELDS = "account_id,account_name,campaign_id,campaign,adset_id,adset_name,adset_targeting,ad_effective_status,spend,impressions";
// Presupuestos configurados en Meta. Se piden aparte y CON `date`: son valores de configuración (no se suman), y sin la fecha Windsor los
// agregaría como si fueran métricas. De cada conjunto se toma el valor del día más reciente que lo informó.
const FIELDS_PRESUPUESTO = "account_id,campaign_id,adset_id,date,campaign_daily_budget,campaign_lifetime_budget,adset_daily_budget,adset_lifetime_budget";

export interface Segmentacion {
  /** Rango de edad configurado, ej. «18 a 45» o «25+»; undefined si no hay. */
  edad?: string;
  /** «Hombres», «Mujeres» o «Todos». */
  genero: string;
  ubicaciones: string[];
  excluidas: string[];
  intereses: string[];
  comportamientos: string[];
  audiencias: string[];
  audienciasExcluidas: string[];
  /** Dónde se muestra: «Automáticas» o la lista (Facebook, Instagram…). */
  dondeSeMuestra: string;
  /** Advantage+ (Meta amplía la audiencia por su cuenta). */
  advantage: boolean;
}

export interface ConjuntoSegmentado {
  accountId: string;
  accountName: string;
  campaignId: string;
  campaignName: string;
  adsetId: string;
  adsetName: string;
  /** true = tiene algún anuncio entregando ahora. undefined = Windsor no informó el estado. */
  activo?: boolean;
  spend: number;
  impressions: number;
  /** undefined = Windsor no trajo la segmentación de este conjunto. */
  segmentacion?: Segmentacion;
  /** Presupuesto configurado en Meta (de la campaña si tiene uno propio; si no, del conjunto). undefined = Windsor no informó ninguno. */
  presupuesto?: PresupuestoMeta;
}

const PLATAFORMAS: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", audience_network: "Audience Network", messenger: "Messenger", threads: "Threads", whatsapp: "WhatsApp" };
const POSICIONES: Record<string, string> = {
  feed: "Feed", story: "Historias", stories: "Historias", reels: "Reels", reels_overlay: "Reels", instream_video: "Videos in-stream", marketplace: "Marketplace",
  video_feeds: "Feed de videos", right_hand_column: "Columna derecha", search: "Búsqueda", profile_feed: "Feed del perfil", explore: "Explorar",
  explore_home: "Inicio de Explorar", shop: "Shop", an_classic: "Audience Network", rewarded_video: "Video con recompensa", facebook_reels: "Reels", ig_search: "Búsqueda",
};

const num = (v: unknown) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))];
const nombres = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (x && typeof x === "object" ? String((x as any).name ?? "") : "")).map((s) => s.trim()) : []);
const lista = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function leerJson(raw: unknown): any | null {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

function lugares(geo: any): string[] {
  if (!geo || typeof geo !== "object") return [];
  const out: string[] = [];
  for (const c of lista(geo.countries)) out.push(String(c));
  for (const k of ["regions", "cities", "neighborhoods", "geo_markets", "places"]) {
    for (const x of lista(geo[k])) {
      const n = String(x?.name ?? "").trim();
      if (!n) continue;
      out.push(k === "cities" && x?.radius ? `${n} (+${x.radius} ${x.distance_unit === "mile" ? "mi" : "km"})` : n);
    }
  }
  for (const x of lista(geo.custom_locations)) out.push(String(x?.name ?? "").trim() || "Ubicación por radio");
  return unicos(out);
}

/** Convierte el JSON de segmentación de Meta en algo legible. null si no hay nada que leer. */
export function leerSegmentacion(raw: unknown): Segmentacion | null {
  const t = leerJson(raw);
  if (!t) return null;

  const min = num(t.age_min);
  const max = num(t.age_max);
  const edad = min && max ? `${min} a ${max}` : min ? `${min}+` : max ? `hasta ${max}` : undefined;

  const g = lista(t.genders).map(Number);
  const genero = g.length === 1 ? (g[0] === 1 ? "Hombres" : g[0] === 2 ? "Mujeres" : "Todos") : "Todos";

  const intereses: string[] = [];
  const comportamientos: string[] = [];
  const otros: string[] = [];
  for (const bloque of lista(t.flexible_spec)) {
    if (!bloque || typeof bloque !== "object") continue;
    for (const [k, v] of Object.entries(bloque)) {
      if (k === "interests") intereses.push(...nombres(v));
      else if (k === "behaviors") comportamientos.push(...nombres(v));
      else otros.push(...nombres(v)); // datos demográficos, eventos de vida, industrias, etc.
    }
  }

  const plataformas = lista(t.publisher_platforms).map((p) => PLATAFORMAS[String(p)] ?? String(p));
  const posiciones = unicos([...lista(t.facebook_positions), ...lista(t.instagram_positions), ...lista(t.messenger_positions), ...lista(t.audience_network_positions)].map((p) => POSICIONES[String(p)] ?? String(p)));
  const dondeSeMuestra = plataformas.length === 0 ? "Automáticas" : posiciones.length ? `${plataformas.join(", ")} · ${posiciones.join(", ")}` : plataformas.join(", ");

  return {
    edad,
    genero,
    ubicaciones: lugares(t.geo_locations),
    excluidas: lugares(t.excluded_geo_locations),
    intereses: unicos(intereses),
    comportamientos: unicos([...comportamientos, ...otros]),
    audiencias: unicos(nombres(t.custom_audiences)),
    audienciasExcluidas: unicos(nombres(t.excluded_custom_audiences)),
    dondeSeMuestra,
    advantage: Number(t.targeting_automation?.advantage_audience) === 1,
  };
}

const activo = (v: unknown): boolean | undefined => {
  const s = String(v ?? "").trim();
  return s ? s.toUpperCase() === "ACTIVE" : undefined;
};

/** Agrupa las filas de Windsor por conjunto de anuncios. Solo conjuntos con gasto; los activos primero y, dentro de cada grupo, de más a menos gastado. */
export function agruparSegmentacion(rows: any[]): ConjuntoSegmentado[] {
  const porConjunto = new Map<string, ConjuntoSegmentado>();
  for (const row of rows) {
    const accountId = String(row.account_id ?? "");
    const adsetId = String(row.adset_id ?? "");
    if (!accountId || !adsetId) continue;
    const key = `${accountId}:${adsetId}`;
    let c = porConjunto.get(key);
    if (!c) {
      c = {
        accountId,
        accountName: String(row.account_name ?? accountId),
        campaignId: String(row.campaign_id ?? ""),
        campaignName: String(row.campaign ?? "").trim(),
        adsetId,
        adsetName: String(row.adset_name ?? adsetId).trim(),
        spend: 0,
        impressions: 0,
      };
      porConjunto.set(key, c);
    }
    c.spend += num(row.spend);
    c.impressions += num(row.impressions);
    const a = activo(row.ad_effective_status);
    if (a !== undefined) c.activo = (c.activo ?? false) || a;
    if (!c.segmentacion) c.segmentacion = leerSegmentacion(row.adset_targeting) ?? undefined;
  }
  return [...porConjunto.values()].filter((c) => c.spend > 0).sort((a, b) => Number(!!b.activo) - Number(!!a.activo) || b.spend - a.spend);
}

/**
 * Le pone a cada conjunto el presupuesto configurado en Meta. De las filas de Windsor (una por conjunto y día) usa, para cada conjunto, la del día más
 * reciente que traiga algún presupuesto; los conjuntos sin ninguno quedan sin `presupuesto` (la tabla muestra «—», nunca un 0 inventado).
 */
export function aplicarPresupuestos(items: ConjuntoSegmentado[], rows: any[]): ConjuntoSegmentado[] {
  const porConjunto = new Map<string, { fecha: string; p: PresupuestoMeta }>();
  for (const row of rows) {
    const key = `${String(row.account_id ?? "")}:${String(row.adset_id ?? "")}`;
    const p = resolverPresupuesto({ campaignDaily: row.campaign_daily_budget, campaignLifetime: row.campaign_lifetime_budget, adsetDaily: row.adset_daily_budget, adsetLifetime: row.adset_lifetime_budget });
    if (!p) continue;
    const fecha = String(row.date ?? "");
    const previo = porConjunto.get(key);
    if (!previo || fecha >= previo.fecha) porConjunto.set(key, { fecha, p });
  }
  return items.map((c) => {
    const hit = porConjunto.get(`${c.accountId}:${c.adsetId}`);
    return hit ? { ...c, presupuesto: hit.p } : c;
  });
}

/** Conjuntos de una cuenta publicitaria o de las campañas de un cliente de comunidades; sin filtro, todos. */
export function filtrarSegmentacion(items: ConjuntoSegmentado[], f: { cuenta?: string | null; cliente?: ClienteComunidad | null }): ConjuntoSegmentado[] {
  if (f.cliente) return items.filter((c) => campanaEsDeCliente(c, f.cliente!));
  const cuenta = normAccountId(f.cuenta);
  return cuenta ? items.filter((c) => normAccountId(c.accountId) === cuenta) : items;
}

export interface SegmentacionResult {
  items: ConjuntoSegmentado[];
  warnings: string[];
  failed?: boolean;
}

export async function fetchMetaSegmentacion(range: ResolvedDateRange): Promise<SegmentacionResult> {
  if (!process.env.WINDSOR_API_KEY) return { items: [], warnings: [] };
  try {
    const [rows, presupuestos] = await Promise.all([
      fetchWindsorRows(CONNECTOR, FIELDS, range.dateFrom, range.dateTo),
      fetchWindsorRows(CONNECTOR, FIELDS_PRESUPUESTO, range.dateFrom, range.dateTo).then(
        (r) => ({ rows: r, warning: null as string | null }),
        (err: any) => ({ rows: [] as any[], warning: `Windsor.ai (Meta Ads, presupuestos): no se pudieron traer los presupuestos configurados, por eso el proyectado figura vacío. Detalle: ${String(err?.message || err).slice(0, 200)}` })
      ),
    ]);
    return { items: aplicarPresupuestos(agruparSegmentacion(rows), presupuestos.rows), warnings: presupuestos.warning ? [presupuestos.warning] : [] };
  } catch (err: any) {
    return { items: [], warnings: [`Windsor.ai (Meta Ads, segmentación): falló la consulta. Detalle: ${String(err?.message || err).slice(0, 300)}`], failed: true };
  }
}
