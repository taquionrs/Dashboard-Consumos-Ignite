/**
 * Orgánico de Instagram, de las páginas de Facebook y de TikTok para la vista Cuentas: reglas puras (sin red) que
 * convierten las filas que devuelve Windsor.ai en métricas por cuenta y por publicación.
 *
 * Los campos de Windsor vienen de windsor.ai/data-field/instagram/ y /facebook_organic/ y se confirman
 * contra una respuesta real: si un campo no existe o está discontinuado, lib/windsorOrganic.ts lo saca
 * del pedido y lo avisa, y acá la métrica queda en `null` (nunca se inventa un cero).
 *
 * Importable desde el servidor y desde el navegador.
 */

export type PlataformaOrganica = "instagram" | "facebook" | "tiktok" | "youtube";

export interface CuentaOrganica {
  plataforma: PlataformaOrganica;
  accountId: string;
  nombre: string;
  /** Seguidores al último dato del período. */
  seguidores: number | null;
  /** Seguidores nuevos en el período (Instagram: altas diarias; Facebook: diferencia entre el primer y el último día). */
  seguidoresNuevos: number | null;
  /** Instagram: suma del alcance diario. Facebook: suma de personas alcanzadas por día. Una persona alcanzada dos días cuenta dos veces. */
  alcance: number | null;
  vistas: number | null;
  interacciones: number | null;
  /** Me gusta del período (Instagram y YouTube: de la cuenta; Facebook y TikTok: Facebook suma sus publicaciones, TikTok la cuenta). */
  likes: number | null;
  /** Guardados del período (Instagram: de la cuenta; TikTok: favoritos de los videos; YouTube: altas a listas de reproducción). Facebook no lo informa. */
  guardados: number | null;
  compartidos: number | null;
  /** Clics en enlaces: Instagram, toques en el enlace y los botones del perfil; Facebook, clics en enlaces de las publicaciones. TikTok y YouTube no lo informan. */
  clicsEnlace: number | null;
  posts: number;
}

export interface PostOrganico {
  plataforma: PlataformaOrganica;
  accountId: string;
  id: string;
  /** AAAA-MM-DD */
  fecha: string | null;
  tipo: string;
  texto: string;
  url: string | null;
  alcance: number | null;
  vistas: number | null;
  likes: number | null;
  comentarios: number | null;
  guardados: number | null;
  compartidos: number | null;
  interacciones: number | null;
}

type Fila = Record<string, unknown>;

/** Número de una celda de Windsor; null si falta, viene vacía o no es un número (nunca NaN). */
export function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

const texto = (v: unknown): string => (typeof v === "string" ? v : v === null || v === undefined ? "" : String(v));
const dia = (v: unknown): string | null => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(texto(v));
  return m ? m[1] : null;
};

/** Suma de una columna; null si ninguna fila la trae. */
function sumar(rows: Fila[], campo: string): number | null {
  let total = 0;
  let hay = false;
  for (const r of rows) {
    const n = numero(r[campo]);
    if (n !== null) {
      total += n;
      hay = true;
    }
  }
  return hay ? total : null;
}

/** Último valor por fecha (la fila de fecha más nueva que trae la columna). */
function ultimo(rows: Fila[], campo: string): number | null {
  let mejor: { fecha: string; n: number } | null = null;
  for (const r of rows) {
    const n = numero(r[campo]);
    if (n === null) continue;
    const fecha = dia(r.date) ?? "";
    if (!mejor || fecha >= mejor.fecha) mejor = { fecha, n };
  }
  return mejor ? mejor.n : null;
}

function primero(rows: Fila[], campo: string): number | null {
  let mejor: { fecha: string; n: number } | null = null;
  for (const r of rows) {
    const n = numero(r[campo]);
    if (n === null) continue;
    const fecha = dia(r.date) ?? "9999";
    if (!mejor || fecha < mejor.fecha) mejor = { fecha, n };
  }
  return mejor ? mejor.n : null;
}

const idDe = (r: Fila, ...campos: string[]): string => {
  for (const c of campos) {
    const v = texto(r[c]).trim();
    if (v) return v;
  }
  return "";
};

function porCuenta(rows: Fila[], ...idCampos: string[]): Map<string, Fila[]> {
  const m = new Map<string, Fila[]>();
  for (const r of rows) {
    const id = idDe(r, ...idCampos);
    if (!id) continue;
    (m.get(id) ?? m.set(id, []).get(id)!).push(r);
  }
  return m;
}

const nombreDe = (rows: Fila[], ...campos: string[]): string => {
  for (const r of rows) {
    const n = idDe(r, ...campos);
    if (n) return n;
  }
  return "";
};

// ---------------------------------------------------------------------------
// Instagram
// ---------------------------------------------------------------------------

/**
 * Instagram "Seguidores nuevos" (follower_count) solo se puede pedir para los últimos 30 días, sin contar hoy: con un período más
 * largo Windsor rechaza el pedido entero (y Pulso lo tomaba por un campo discontinuado). Devuelve el tramo del período que sí se
 * puede pedir, o null si no queda ninguno (período de hoy o más viejo que 30 días). `recortado` = el período empezaba antes de la
 * ventana (que solo falte hoy no se avisa). Fechas AAAA-MM-DD.
 */
export const IG_SEGUIDORES_NUEVOS_DIAS = 30;

export function rangoSeguidoresNuevosIG(desde: string, hasta: string, hoy: string): { desde: string; hasta: string; recortado: boolean } | null {
  const dia = (iso: string, delta: number) => {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
  };
  const minimo = dia(hoy, -IG_SEGUIDORES_NUEVOS_DIAS);
  const maximo = dia(hoy, -1);
  const d = desde < minimo ? minimo : desde;
  const h = hasta > maximo ? maximo : hasta;
  if (d > h) return null;
  return { desde: d, hasta: h, recortado: d !== desde };
}

/**
 * TikTok orgánico solo entrega los últimos 60 días: con un período más largo Windsor rechaza el pedido entero («Please select a start
 * date within the last 60 days»). Devuelve el tramo del período que sí se puede pedir (desde hoy -59 hasta hoy), o null si no queda
 * ninguno (período más viejo que eso). `recortado` = el período empezaba antes de la ventana. Fechas AAAA-MM-DD.
 */
export const TIKTOK_DIAS_MAX = 60;

export function rangoTiktok(desde: string, hasta: string, hoy: string): { desde: string; hasta: string; recortado: boolean } | null {
  const d0 = new Date(hoy + "T12:00:00Z");
  d0.setUTCDate(d0.getUTCDate() - (TIKTOK_DIAS_MAX - 1));
  const minimo = d0.toISOString().slice(0, 10);
  const d = desde < minimo ? minimo : desde;
  const h = hasta > hoy ? hoy : hasta;
  if (d > h) return null;
  return { desde: d, hasta: h, recortado: d !== desde };
}

export interface FilasInstagram {
  /** Datos del perfil (followers_count). */
  perfil: Fila[];
  /** Un registro por día: follower_count, reach. */
  diario: Fila[];
  /** Totales por día: views, total_interactions. */
  totales: Fila[];
  /** Una fila por publicación. */
  posts: Fila[];
}

export function cuentasInstagram(f: FilasInstagram): CuentaOrganica[] {
  const ids = new Set<string>();
  const grupos = [f.perfil, f.diario, f.totales, f.posts].map((rows) => porCuenta(rows, "account_id", "user_id"));
  for (const g of grupos) for (const id of g.keys()) ids.add(id);
  const [perfil, diario, totales, posts] = grupos;
  return [...ids].map((id) => {
    const filas = [...(perfil.get(id) ?? []), ...(diario.get(id) ?? []), ...(totales.get(id) ?? []), ...(posts.get(id) ?? [])];
    return {
      plataforma: "instagram" as const,
      accountId: id,
      nombre: nombreDe(filas, "username", "account_name", "user_name", "name") || id,
      seguidores: ultimo(perfil.get(id) ?? [], "followers_count"),
      seguidoresNuevos: sumar(diario.get(id) ?? [], "follower_count"),
      alcance: sumar(diario.get(id) ?? [], "reach"),
      vistas: sumar(totales.get(id) ?? [], "views"),
      interacciones: sumar(totales.get(id) ?? [], "total_interactions"),
      likes: sumar(totales.get(id) ?? [], "likes"),
      guardados: sumar(totales.get(id) ?? [], "saves"),
      compartidos: sumar(totales.get(id) ?? [], "shares"),
      clicsEnlace: sumar(totales.get(id) ?? [], "profile_links_taps"),
      posts: (posts.get(id) ?? []).length,
    };
  });
}

export function postsInstagram(rows: Fila[]): PostOrganico[] {
  const out: PostOrganico[] = [];
  for (const r of rows) {
    const id = idDe(r, "media_id");
    const accountId = idDe(r, "account_id", "user_id");
    if (!id || !accountId) continue;
    const likes = numero(r.media_like_count);
    const comentarios = numero(r.media_comments_count);
    const guardados = numero(r.media_saved);
    const compartidos = numero(r.media_shares);
    const partes = [likes, comentarios, guardados, compartidos];
    out.push({
      plataforma: "instagram",
      accountId,
      id,
      fecha: dia(r.timestamp),
      tipo: idDe(r, "media_type") || "—",
      texto: texto(r.media_caption).replace(/\s+/g, " ").trim().slice(0, 140),
      url: idDe(r, "media_permalink") || null,
      alcance: numero(r.media_reach),
      vistas: numero(r.media_views),
      likes,
      comentarios,
      guardados,
      compartidos,
      interacciones: numero(r.media_engagement) ?? (partes.some((p) => p !== null) ? partes.reduce<number>((s, p) => s + (p ?? 0), 0) : null),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// TikTok
// ---------------------------------------------------------------------------

export interface FilasTiktok {
  /** Un registro por día: followers_count (altas del día), total_followers_count, video_views, likes, comments, shares, unique_video_views. */
  diario: Fila[];
  /** Una fila por video. */
  posts: Fila[];
}

/** Suma de varias columnas; null si ninguna trae dato. */
function sumarVarias(rows: Fila[], campos: string[]): number | null {
  const partes = campos.map((c) => sumar(rows, c));
  return partes.some((p) => p !== null) ? partes.reduce<number>((s, p) => s + (p ?? 0), 0) : null;
}

export function cuentasTiktok(f: FilasTiktok): CuentaOrganica[] {
  const ids = new Set<string>();
  const grupos = [f.diario, f.posts].map((rows) => porCuenta(rows, "account_id", "username"));
  for (const g of grupos) for (const id of g.keys()) ids.add(id);
  const [diario, posts] = grupos;
  return [...ids].map((id) => {
    const d = diario.get(id) ?? [];
    return {
      plataforma: "tiktok" as const,
      accountId: id,
      nombre: nombreDe([...d, ...(posts.get(id) ?? [])], "username", "account_name", "display_name") || id,
      // Windsor devuelve 0 como total aunque la cuenta tenga seguidores (y sume nuevos): ese 0 es «sin dato».
      seguidores: ultimo(d, "total_followers_count") || null,
      seguidoresNuevos: sumar(d, "followers_count"),
      alcance: sumar(d, "unique_video_views"),
      vistas: sumar(d, "video_views"),
      interacciones: sumarVarias(d, ["likes", "comments", "shares"]),
      likes: sumar(d, "likes"),
      guardados: sumar(posts.get(id) ?? [], "video_favorites"),
      compartidos: sumar(d, "shares"),
      clicsEnlace: null,
      posts: (posts.get(id) ?? []).length,
    };
  });
}

export function postsTiktok(rows: Fila[]): PostOrganico[] {
  const out: PostOrganico[] = [];
  for (const r of rows) {
    const id = idDe(r, "video_id");
    const accountId = idDe(r, "account_id", "username");
    if (!id || !accountId) continue;
    const likes = numero(r.video_likes);
    const comentarios = numero(r.video_comments);
    const compartidos = numero(r.video_shares);
    out.push({
      plataforma: "tiktok",
      accountId,
      id,
      fecha: dia(r.video_create_datetime),
      tipo: "Video",
      texto: texto(r.video_caption).replace(/\s+/g, " ").trim().slice(0, 140),
      url: idDe(r, "video_share_url") || null,
      alcance: numero(r.video_reach),
      vistas: numero(r.video_views_count),
      likes,
      comentarios,
      guardados: numero(r.video_favorites),
      compartidos,
      interacciones: [likes, comentarios, compartidos].some((p) => p !== null) ? (likes ?? 0) + (comentarios ?? 0) + (compartidos ?? 0) : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// YouTube
// ---------------------------------------------------------------------------

export interface FilasYoutube {
  /** Un registro por día del canal: subscriber_count, subscribers_gained_channel, subscribers_lost_channel, views, likes, comments, shares, videos_added_to_playlists. */
  diario: Fila[];
  /** Una fila por video (campo `video` = id del video). */
  posts: Fila[];
}

export function cuentasYoutube(f: FilasYoutube): CuentaOrganica[] {
  const ids = new Set<string>();
  const grupos = [f.diario, f.posts].map((rows) => porCuenta(rows, "channel_id", "account_id"));
  for (const g of grupos) for (const id of g.keys()) ids.add(id);
  const [diario, posts] = grupos;
  return [...ids].map((id) => {
    const d = diario.get(id) ?? [];
    const ganados = sumar(d, "subscribers_gained_channel");
    const perdidos = sumar(d, "subscribers_lost_channel");
    return {
      plataforma: "youtube" as const,
      accountId: id,
      nombre: nombreDe([...d, ...(posts.get(id) ?? [])], "channel_title", "account_name") || id,
      seguidores: ultimo(d, "subscriber_count"),
      seguidoresNuevos: ganados === null ? null : ganados - (perdidos ?? 0),
      alcance: null,
      vistas: sumar(d, "views"),
      interacciones: sumarVarias(d, ["likes", "comments", "shares"]),
      likes: sumar(d, "likes"),
      guardados: sumar(d, "videos_added_to_playlists"),
      compartidos: sumar(d, "shares"),
      clicsEnlace: null,
      posts: (posts.get(id) ?? []).length,
    };
  });
}

export function postsYoutube(rows: Fila[]): PostOrganico[] {
  const out: PostOrganico[] = [];
  for (const r of rows) {
    const id = idDe(r, "video");
    const accountId = idDe(r, "channel_id", "account_id");
    if (!id || !accountId) continue;
    const likes = numero(r.likes) ?? numero(r.video_like_count);
    const comentarios = numero(r.comments) ?? numero(r.video_comment_count);
    const compartidos = numero(r.shares);
    out.push({
      plataforma: "youtube",
      accountId,
      id,
      fecha: dia(r.published_at),
      tipo: "Video",
      texto: texto(r.video_title).replace(/\s+/g, " ").trim().slice(0, 140),
      url: idDe(r, "videourl") || null,
      alcance: null,
      vistas: numero(r.views) ?? numero(r.video_view_count),
      likes,
      comentarios,
      guardados: numero(r.videos_added_to_playlists),
      compartidos,
      interacciones: [likes, comentarios, compartidos].some((p) => p !== null) ? (likes ?? 0) + (comentarios ?? 0) + (compartidos ?? 0) : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Facebook (páginas)
// ---------------------------------------------------------------------------

export interface FilasFacebook {
  /** Un registro por día: page_fans, page_post_engagements, page_total_media_view_unique, page_impressions. */
  diario: Fila[];
  /** Una fila por publicación. */
  posts: Fila[];
}

export function cuentasFacebook(f: FilasFacebook): CuentaOrganica[] {
  const ids = new Set<string>();
  const grupos = [f.diario, f.posts].map((rows) => porCuenta(rows, "page_id", "account_id"));
  for (const g of grupos) for (const id of g.keys()) ids.add(id);
  const [diario, posts] = grupos;
  return [...ids].map((id) => {
    const d = diario.get(id) ?? [];
    const primeroFans = primero(d, "page_fans");
    const ultimoFans = ultimo(d, "page_fans");
    return {
      plataforma: "facebook" as const,
      accountId: id,
      nombre: nombreDe([...d, ...(posts.get(id) ?? [])], "page_name", "account_name") || id,
      seguidores: ultimoFans,
      seguidoresNuevos: primeroFans !== null && ultimoFans !== null ? ultimoFans - primeroFans : null,
      alcance: sumar(d, "page_total_media_view_unique"),
      vistas: sumar(d, "page_impressions"),
      interacciones: sumar(d, "page_post_engagements"),
      likes: sumarVarias(posts.get(id) ?? [], ["post_reactions_total"]) ?? sumar(posts.get(id) ?? [], "post_reactions_like_total"),
      guardados: null,
      compartidos: sumar(posts.get(id) ?? [], "post_activity_by_action_type_share"),
      clicsEnlace: sumar(posts.get(id) ?? [], "post_clicks_by_type_link_clicks") ?? sumar(d, "page_total_actions"),
      posts: (posts.get(id) ?? []).length,
    };
  });
}

export function postsFacebook(rows: Fila[]): PostOrganico[] {
  const out: PostOrganico[] = [];
  for (const r of rows) {
    const id = idDe(r, "post_id");
    const accountId = idDe(r, "page_id", "account_id");
    if (!id || !accountId) continue;
    const likes = numero(r.post_reactions_total) ?? numero(r.post_reactions_like_total);
    const comentarios = numero(r.post_comments_total);
    const compartidos = numero(r.post_activity_by_action_type_share);
    out.push({
      plataforma: "facebook",
      accountId,
      id,
      fecha: dia(r.post_created_time),
      tipo: idDe(r, "media_type", "type") || "—",
      texto: texto(r.post_message ?? r.post_message_oneline).replace(/\s+/g, " ").trim().slice(0, 140),
      url: idDe(r, "permalink_url", "url") || null,
      alcance: numero(r.post_total_media_view_unique),
      vistas: numero(r.post_impressions),
      likes,
      comentarios,
      guardados: null,
      compartidos,
      interacciones: numero(r.post_engagements) ?? ([likes, comentarios, compartidos].some((p) => p !== null) ? (likes ?? 0) + (comentarios ?? 0) + (compartidos ?? 0) : null),
    });
  }
  return out;
}

/** Publicaciones del período, las de más interacciones primero (las que no traen el dato, al final por fecha). */
export function ordenarPosts(posts: PostOrganico[]): PostOrganico[] {
  return [...posts].sort((a, b) => (b.interacciones ?? -1) - (a.interacciones ?? -1) || (b.fecha ?? "").localeCompare(a.fecha ?? ""));
}
