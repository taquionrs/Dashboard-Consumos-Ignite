import { fetchWindsorRows } from "./windsorFetch";
import { fetchTiktokCampaigns } from "./windsorTiktok";
import { resolveDateRange, type ResolvedDateRange } from "./windsor";
import {
  cuentasFacebook,
  cuentasInstagram,
  cuentasTiktok,
  cuentasYoutube,
  ordenarPosts,
  rangoSeguidoresNuevosIG,
  rangoTiktok,
  postsFacebook,
  postsInstagram,
  postsTiktok,
  postsYoutube,
  type CuentaOrganica,
  type PlataformaOrganica,
  type PostOrganico,
} from "./organicoCore";

/**
 * Orgánico de Instagram, páginas de Facebook, TikTok y YouTube vía Windsor.ai (connectors `instagram`, `facebook_organic`,
 * `tiktok_organic` y `youtube`). Las reglas para armar las métricas están en lib/organicoCore.ts.
 *
 * Los nombres de campo salen de windsor.ai/data-field/<conector>/. Windsor rechaza con un 400 el pedido entero si un
 * solo campo no existe o está discontinuado, así que `pedir` saca ese campo, reintenta y deja un aviso con lo que no
 * se pudo leer. Cada consulta es independiente: si una falla, las otras siguen.
 *
 * Cada red tiene que estar conectada como fuente en la cuenta de Windsor.ai. Si no lo está, Windsor responde 400
 * `no_accounts_configured` con el link para conectarla: eso no es una falla de Pulso, se informa como «sin conectar».
 *
 * SOLO SERVER-SIDE.
 */

type Fila = Record<string, unknown>;

export interface FuenteOrganica {
  plataforma: PlataformaOrganica;
  /** ok = al menos una consulta respondió; sin_conectar = Windsor no tiene cuentas de esa red; error = falló por otro motivo. */
  estado: "ok" | "sin_conectar" | "error";
  /** Link de Windsor para conectar la red (solo si estado = sin_conectar). */
  conectarUrl?: string;
}

export interface OrganicoResult {
  cuentas: CuentaOrganica[];
  posts: PostOrganico[];
  fuentes: FuenteOrganica[];
  /** Gasto de TikTok Ads del período por cuenta publicitaria, para mostrar «gasto si hay pauta» junto al orgánico de TikTok. */
  pautaTiktok: { accountId: string; accountName: string; gasto: number }[];
  warnings: string[];
  /** Ninguna red respondió y alguna falló por un motivo que no es «sin conectar». */
  sinFuente: boolean;
}

const MAX_POSTS = 300;
const MAX_REINTENTOS = 8;
const CONECTAR_POR_DEFECTO: Record<PlataformaOrganica, string> = {
  instagram: "https://onboard.windsor.ai?datasource=instagram",
  facebook: "https://onboard.windsor.ai?datasource=facebook_organic",
  tiktok: "https://onboard.windsor.ai?datasource=tiktok_organic",
  youtube: "https://onboard.windsor.ai?datasource=youtube",
};

/** Campo que Windsor dice que no reconoce, si el mensaje lo nombra. */
function campoRechazado(mensaje: string, pedidos: string[], obligatorios: string[]): string | null {
  const m = /(?:unknown[_ ]field|invalid[_ ]field|not (?:a )?valid field)[^a-z0-9_]{0,40}([a-z][a-z0-9_]*)/i.exec(mensaje);
  if (m && pedidos.includes(m[1]) && !obligatorios.includes(m[1])) return m[1];
  // Mensaje corto que nombra un solo campo pedido: sirve. Uno largo suele listar todos los válidos: no se adivina.
  if (mensaje.length < 400) {
    const nombrados = pedidos.filter((c) => !obligatorios.includes(c) && new RegExp(`\\b${c}\\b`).test(mensaje));
    if (nombrados.length === 1) return nombrados[0];
  }
  return null;
}

async function pedir(connector: string, etiqueta: string, campos: string[], obligatorios: string[], range: ResolvedDateRange, warnings: string[]): Promise<Fila[]> {
  let actuales = [...campos];
  const quitados: string[] = [];
  for (let i = 0; i <= MAX_REINTENTOS; i++) {
    try {
      const rows = await fetchWindsorRows(connector, actuales.join(","), range.dateFrom, range.dateTo);
      if (quitados.length) warnings.push(`Windsor no reconoce o discontinuó estos campos de ${etiqueta}: ${quitados.join(", ")}. Esas métricas no se muestran.`);
      return rows as Fila[];
    } catch (err: any) {
      const mensaje = String(err?.message || err);
      const culpable = /^HTTP 4\d\d/.test(mensaje) ? campoRechazado(mensaje, actuales, obligatorios) : null;
      if (!culpable) throw err;
      actuales = actuales.filter((c) => c !== culpable);
      quitados.push(culpable);
    }
  }
  throw new Error(`demasiados campos rechazados (${quitados.join(", ")})`);
}

interface Intento {
  rows: Fila[];
  ok: boolean;
  /** Windsor respondió que la red no tiene cuentas conectadas. */
  sinConectar: boolean;
  conectarUrl?: string;
}

/** Corre una consulta; si falla devuelve [] y deja el motivo en los avisos (salvo «sin conectar», que se informa aparte). */
async function intentar(etiqueta: string, warnings: string[], fn: () => Promise<Fila[]>): Promise<Intento> {
  try {
    return { rows: await fn(), ok: true, sinConectar: false };
  } catch (err: any) {
    const mensaje = String(err?.message || err);
    if (/no_accounts_configured/.test(mensaje)) {
      return { rows: [], ok: false, sinConectar: true, conectarUrl: /"connect_url"\s*:\s*"(https:\/\/[^"]+)"/.exec(mensaje)?.[1] };
    }
    warnings.push(`Windsor.ai (${etiqueta}): falló la consulta. Detalle: ${mensaje.slice(0, 300)}`);
    return { rows: [], ok: false, sinConectar: false };
  }
}

function fuenteDe(plataforma: PlataformaOrganica, intentos: Intento[]): FuenteOrganica {
  if (intentos.some((i) => i.ok)) return { plataforma, estado: "ok" };
  if (intentos.every((i) => i.sinConectar)) return { plataforma, estado: "sin_conectar", conectarUrl: intentos.find((i) => i.conectarUrl)?.conectarUrl ?? CONECTAR_POR_DEFECTO[plataforma] };
  return { plataforma, estado: "error" };
}

/** Gasto de TikTok Ads por cuenta publicitaria en el período. Si falla, queda vacío y se avisa: no tira abajo el orgánico. */
async function gastoTiktokAds(range: ResolvedDateRange, warnings: string[]): Promise<{ accountId: string; accountName: string; gasto: number }[]> {
  try {
    const { campaigns, failed } = await fetchTiktokCampaigns(range);
    if (failed) throw new Error("TikTok Ads no respondió");
    const porCuenta = new Map<string, { accountId: string; accountName: string; gasto: number }>();
    for (const c of campaigns) {
      const gasto = Number.isFinite(c.spend) ? c.spend : 0;
      const a = porCuenta.get(c.accountId) ?? { accountId: c.accountId, accountName: c.accountName, gasto: 0 };
      a.gasto += gasto;
      porCuenta.set(c.accountId, a);
    }
    return [...porCuenta.values()];
  } catch (err: any) {
    warnings.push(`No se pudo leer el gasto de TikTok Ads para mostrarlo junto al orgánico. Detalle: ${String(err?.message || err).slice(0, 200)}`);
    return [];
  }
}

export async function fetchOrganico(range: ResolvedDateRange): Promise<OrganicoResult> {
  const warnings: string[] = [];
  const IG = "instagram";
  const FB = "facebook_organic";
  const TT = "tiktok_organic";
  const YT = "youtube";
  const igId = ["account_id"];
  const hoy = resolveDateRange("today").dateTo;
  // TikTok solo entrega los últimos 60 días: con un período más largo se pide el tramo que entra y se avisa (ver rangoTiktok).
  const ttTramo = rangoTiktok(range.dateFrom, range.dateTo, hoy);
  const ttRange = ttTramo ? { ...range, dateFrom: ttTramo.desde, dateTo: ttTramo.hasta } : null;
  if (!ttTramo) warnings.push("TikTok: solo informa los últimos 60 días y el período elegido queda fuera de esa ventana.");
  else if (ttTramo.recortado) warnings.push(`TikTok: solo informa los últimos 60 días. Se muestran los del ${ttTramo.desde} al ${ttTramo.hasta}.`);

  const [igPerfil, igDiario, igTotales, igPosts, fbDiario, fbPosts, ttDiario, ttPosts, ytDiario, ytPosts, ttAds] = await Promise.all([
    intentar("Instagram, perfil", warnings, () => pedir(IG, "Instagram (perfil)", ["account_id", "username", "account_name", "date", "followers_count"], igId, range, warnings)),
    intentar("Instagram, alcance diario", warnings, async () => {
      const alcance = await pedir(IG, "Instagram (diario)", ["account_id", "username", "account_name", "date", "reach"], igId, range, warnings);
      // Seguidores nuevos: Windsor solo lo informa para los últimos 30 días (sin hoy). Va en un pedido aparte para que un período
      // largo no tire abajo el alcance, y se avisa cuando el tramo es más corto que el período elegido.
      const tramo = rangoSeguidoresNuevosIG(range.dateFrom, range.dateTo, hoy);
      if (!tramo) {
        warnings.push("Seguidores nuevos de Instagram: Windsor solo los informa de los últimos 30 días (sin contar hoy) y el período elegido queda fuera de esa ventana.");
        return alcance;
      }
      let nuevos: Fila[] = [];
      try {
        nuevos = await pedir(IG, "Instagram (seguidores nuevos)", ["account_id", "username", "account_name", "date", "follower_count"], igId, { ...range, dateFrom: tramo.desde, dateTo: tramo.hasta }, warnings);
        if (tramo.recortado) warnings.push(`Seguidores nuevos de Instagram: Windsor solo los informa de los últimos 30 días (sin contar hoy). Se muestran los del ${tramo.desde} al ${tramo.hasta}.`);
      } catch (err: any) {
        warnings.push(`Windsor.ai (Instagram, seguidores nuevos): falló la consulta. Detalle: ${String(err?.message || err).slice(0, 300)}`);
      }
      return [...alcance, ...nuevos];
    }),
    intentar("Instagram, vistas e interacciones", warnings, () =>
      pedir(IG, "Instagram (totales)", ["account_id", "username", "account_name", "date", "views", "total_interactions", "likes", "saves", "shares", "profile_links_taps"], igId, range, warnings)
    ),
    intentar("Instagram, publicaciones", warnings, () =>
      pedir(
        IG,
        "Instagram (publicaciones)",
        ["account_id", "username", "account_name", "media_id", "media_caption", "media_permalink", "media_type", "timestamp", "media_reach", "media_views", "media_like_count", "media_comments_count", "media_saved", "media_shares", "media_engagement"],
        ["account_id", "media_id"],
        range,
        warnings
      )
    ),
    intentar("Facebook, páginas", warnings, () =>
      pedir(FB, "Facebook (páginas)", ["page_id", "page_name", "date", "page_fans", "page_post_engagements", "page_total_media_view_unique", "page_impressions", "page_total_actions"], ["page_id"], range, warnings)
    ),
    intentar("Facebook, publicaciones", warnings, () =>
      pedir(
        FB,
        "Facebook (publicaciones)",
        ["page_id", "page_name", "post_id", "post_created_time", "post_message", "permalink_url", "media_type", "post_reactions_total", "post_comments_total", "post_activity_by_action_type_share", "post_total_media_view_unique", "post_impressions", "post_engagements", "post_clicks_by_type_link_clicks"],
        ["page_id", "post_id"],
        range,
        warnings
      )
    ),
    intentar("TikTok, cuenta", warnings, async () =>
      ttRange ? pedir(
        TT,
        "TikTok (cuenta)",
        ["account_id", "username", "account_name", "date", "followers_count", "total_followers_count", "video_views", "likes", "comments", "shares", "unique_video_views"],
        ["account_id"],
        ttRange,
        warnings
      ) : []
    ),
    intentar("TikTok, videos", warnings, async () =>
      ttRange ? pedir(
        TT,
        "TikTok (videos)",
        ["account_id", "username", "video_id", "video_caption", "video_share_url", "video_create_datetime", "video_views_count", "video_likes", "video_comments", "video_shares", "video_reach", "video_favorites"],
        ["account_id", "video_id"],
        ttRange,
        warnings
      ) : []
    ),
    intentar("YouTube, canal", warnings, () =>
      pedir(
        YT,
        "YouTube (canal)",
        ["channel_id", "channel_title", "account_name", "date", "subscriber_count", "subscribers_gained_channel", "subscribers_lost_channel", "views", "likes", "comments", "shares", "videos_added_to_playlists"],
        ["channel_id"],
        range,
        warnings
      )
    ),
    intentar("YouTube, videos", warnings, () =>
      pedir(
        YT,
        "YouTube (videos)",
        ["channel_id", "channel_title", "video", "video_title", "published_at", "videourl", "views", "likes", "comments", "shares", "videos_added_to_playlists"],
        ["channel_id", "video"],
        range,
        warnings
      )
    ),
    gastoTiktokAds(range, warnings),
  ]);

  const fuentes = [
    fuenteDe("instagram", [igPerfil, igDiario, igTotales, igPosts]),
    fuenteDe("facebook", [fbDiario, fbPosts]),
    fuenteDe("tiktok", [ttDiario, ttPosts]),
    fuenteDe("youtube", [ytDiario, ytPosts]),
  ];

  const cuentas = [
    ...cuentasInstagram({ perfil: igPerfil.rows, diario: igDiario.rows, totales: igTotales.rows, posts: igPosts.rows }),
    ...cuentasFacebook({ diario: fbDiario.rows, posts: fbPosts.rows }),
    ...cuentasTiktok({ diario: ttDiario.rows, posts: ttPosts.rows }),
    ...cuentasYoutube({ diario: ytDiario.rows, posts: ytPosts.rows }),
  ].sort((a, b) => (b.seguidores ?? -1) - (a.seguidores ?? -1) || a.nombre.localeCompare(b.nombre, "es"));

  const posts = ordenarPosts([...postsInstagram(igPosts.rows), ...postsFacebook(fbPosts.rows), ...postsTiktok(ttPosts.rows), ...postsYoutube(ytPosts.rows)]).slice(0, MAX_POSTS);
  const sinFuente = fuentes.every((f) => f.estado !== "ok") && fuentes.some((f) => f.estado === "error");
  return { cuentas, posts, fuentes, pautaTiktok: ttAds, warnings, sinFuente };
}
