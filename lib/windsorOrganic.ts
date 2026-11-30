import { fetchWindsorRows } from "./windsorFetch";
import type { ResolvedDateRange } from "./windsor";
import {
  cuentasFacebook,
  cuentasInstagram,
  ordenarPosts,
  postsFacebook,
  postsInstagram,
  type CuentaOrganica,
  type PostOrganico,
} from "./organicoCore";

/**
 * Orgánico de Instagram y de páginas de Facebook vía Windsor.ai (connectors `instagram` y `facebook_organic`).
 * Las reglas para armar las métricas están en lib/organicoCore.ts.
 *
 * Los nombres de campo salen de windsor.ai/data-field/instagram/ y /facebook_organic/. Windsor rechaza con un 400
 * el pedido entero si un solo campo no existe o está discontinuado, así que `pedir` saca ese campo, reintenta y
 * deja un aviso con lo que no se pudo leer. Cada consulta es independiente: si una falla, las otras siguen.
 *
 * Requiere que Instagram y Facebook (páginas) estén conectados como fuentes en la cuenta de Windsor.ai.
 * Sin esto, o sin permiso de la cuenta, cada consulta falla con su motivo y la pantalla lo explica.
 *
 * SOLO SERVER-SIDE.
 */

type Fila = Record<string, unknown>;

export interface OrganicoResult {
  cuentas: CuentaOrganica[];
  posts: PostOrganico[];
  warnings: string[];
  /** Ninguna de las dos fuentes respondió: casi seguro no están conectadas en Windsor. */
  sinFuente: boolean;
}

const MAX_POSTS = 300;
const MAX_REINTENTOS = 8;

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

/** Corre una consulta; si falla devuelve [] y deja el motivo en los avisos. */
async function intentar(etiqueta: string, warnings: string[], fn: () => Promise<Fila[]>): Promise<{ rows: Fila[]; ok: boolean }> {
  try {
    return { rows: await fn(), ok: true };
  } catch (err: any) {
    warnings.push(`Windsor.ai (${etiqueta}): falló la consulta. Detalle: ${String(err?.message || err).slice(0, 300)}`);
    return { rows: [], ok: false };
  }
}

export async function fetchOrganico(range: ResolvedDateRange): Promise<OrganicoResult> {
  const warnings: string[] = [];
  const IG = "instagram";
  const FB = "facebook_organic";
  const igId = ["account_id"];

  const [igPerfil, igDiario, igTotales, igPosts, fbDiario, fbPosts] = await Promise.all([
    intentar("Instagram, perfil", warnings, () => pedir(IG, "Instagram (perfil)", ["account_id", "username", "account_name", "date", "followers_count"], igId, range, warnings)),
    intentar("Instagram, alcance diario", warnings, () => pedir(IG, "Instagram (diario)", ["account_id", "username", "account_name", "date", "follower_count", "reach"], igId, range, warnings)),
    intentar("Instagram, vistas e interacciones", warnings, () =>
      pedir(IG, "Instagram (totales)", ["account_id", "username", "account_name", "date", "views", "total_interactions"], igId, range, warnings)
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
      pedir(FB, "Facebook (páginas)", ["page_id", "page_name", "date", "page_fans", "page_post_engagements", "page_total_media_view_unique", "page_impressions"], ["page_id"], range, warnings)
    ),
    intentar("Facebook, publicaciones", warnings, () =>
      pedir(
        FB,
        "Facebook (publicaciones)",
        ["page_id", "page_name", "post_id", "post_created_time", "post_message", "permalink_url", "media_type", "post_reactions_total", "post_comments_total", "post_activity_by_action_type_share", "post_total_media_view_unique", "post_impressions", "post_engagements"],
        ["page_id", "post_id"],
        range,
        warnings
      )
    ),
  ]);

  const cuentas = [
    ...cuentasInstagram({ perfil: igPerfil.rows, diario: igDiario.rows, totales: igTotales.rows, posts: igPosts.rows }),
    ...cuentasFacebook({ diario: fbDiario.rows, posts: fbPosts.rows }),
  ].sort((a, b) => (b.seguidores ?? -1) - (a.seguidores ?? -1) || a.nombre.localeCompare(b.nombre, "es"));

  const posts = ordenarPosts([...postsInstagram(igPosts.rows), ...postsFacebook(fbPosts.rows)]).slice(0, MAX_POSTS);
  const sinFuente = ![igPerfil, igDiario, igTotales, igPosts, fbDiario, fbPosts].some((r) => r.ok);
  return { cuentas, posts, warnings, sinFuente };
}
