// Convención de UTMs (ver el Plan de UTMs en docs/reference/plan-de-utms.pdf).
export const SOURCES = ["instagram", "tiktok", "youtube", "facebook", "spotify", "linkedin", "whatsapp", "email", "qr", "meta", "google"] as const;
export const MEDIUMS = ["social", "paid_social", "paid_video", "cpc", "influencer", "email", "qr", "referral"] as const;
export const CONTENTS = ["bio", "story", "reel", "post", "descripcion", "comentario-fijado", "grupo", "afiche", "boton-principal", "anuncio-a", "anuncio-b", "ugc"] as const;

export type Preset = {
  id: string;
  label: string;
  source: string;
  medium: string;
  content: string;
  campaign: string; // puede llevar {tema}, {lugar}, {barrio} y {aamm}
  permanent?: boolean;
};

export const PRESETS: Preset[] = [
  { id: "ig-bio", label: "Bio de Instagram", source: "instagram", medium: "social", content: "bio", campaign: "bio-permanente", permanent: true },
  { id: "ig-story", label: "Link de las historias de Instagram", source: "instagram", medium: "social", content: "story", campaign: "historias-{tema}-{aamm}" },
  { id: "ig-reel", label: "Reel de Instagram", source: "instagram", medium: "social", content: "reel", campaign: "reel-{tema}-{aamm}" },
  { id: "tt-bio", label: "Bio de TikTok", source: "tiktok", medium: "social", content: "bio", campaign: "bio-permanente", permanent: true },
  { id: "tt-video", label: "Video de TikTok (comentario fijado)", source: "tiktok", medium: "social", content: "comentario-fijado", campaign: "video-{tema}-{aamm}" },
  { id: "yt-perfil", label: "Perfil de YouTube", source: "youtube", medium: "social", content: "bio", campaign: "perfil-permanente", permanent: true },
  { id: "yt-desc", label: "Descripción de los videos de YouTube", source: "youtube", medium: "social", content: "descripcion", campaign: "descripcion-permanente", permanent: true },
  { id: "yt-com", label: "Comentario fijado de un video de YouTube", source: "youtube", medium: "social", content: "comentario-fijado", campaign: "video-{tema}-{aamm}" },
  { id: "fb-pagina", label: "Página de Facebook", source: "facebook", medium: "social", content: "bio", campaign: "pagina-permanente", permanent: true },
  { id: "sp-perfil", label: "Perfil de Spotify", source: "spotify", medium: "social", content: "bio", campaign: "perfil-permanente", permanent: true },
  { id: "sp-desc", label: "Descripción de los episodios de Spotify", source: "spotify", medium: "social", content: "descripcion", campaign: "descripcion-permanente", permanent: true },
  { id: "li-post", label: "Publicación en LinkedIn", source: "linkedin", medium: "social", content: "post", campaign: "post-{tema}-{aamm}" },
  { id: "li-perfil", label: "Perfil de la página de LinkedIn", source: "linkedin", medium: "social", content: "bio", campaign: "perfil-permanente", permanent: true },
  { id: "wa-perfil", label: "Perfil de WhatsApp", source: "whatsapp", medium: "social", content: "bio", campaign: "perfil-permanente", permanent: true },
  { id: "wa-grupo", label: "Difusión a grupos de WhatsApp", source: "whatsapp", medium: "social", content: "grupo", campaign: "difusion-{tema}-{aamm}" },
  { id: "qr", label: "Código QR en cartelería o piezas impresas", source: "qr", medium: "qr", content: "afiche", campaign: "carteleria-{lugar}-{aamm}" },
  { id: "email", label: "Email o newsletter", source: "email", medium: "email", content: "boton-principal", campaign: "newsletter-{aamm}" },
];

/** El link fijo del perfil de cada red (uno por red). */
export const PERFILES = [
  { red: "instagram", preset: "ig-bio" },
  { red: "tiktok", preset: "tt-bio" },
  { red: "youtube", preset: "yt-perfil" },
  { red: "facebook", preset: "fb-pagina" },
  { red: "linkedin", preset: "li-perfil" },
  { red: "spotify", preset: "sp-perfil" },
  { red: "whatsapp", preset: "wa-perfil" },
];

/** Lo que Meta reemplaza solo en cada anuncio. */
export const META_CAMPAIGN = "{{campaign.name}}";
export const META_PARAMS = "utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}";

/** Lo mismo en TikTok: reemplaza solo el nombre de la campaña y del anuncio. */
export const TIKTOK_CAMPAIGN = "__CAMPAIGN_NAME__";
export const TIKTOK_PARAMS = "utm_source=tiktok&utm_medium=paid_social&utm_campaign=__CAMPAIGN_NAME__&utm_content=__CID_NAME__";

/** Año y mes actuales, en el formato de la convención (diciembre de 2026 = 2612). */
export const aamm = (d = new Date()) => `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;

/** Minúsculas, sin acentos, guiones en vez de espacios. */
export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");

/** Revisa un valor libre (campaña o contenido) y devuelve los problemas, en lenguaje simple. */
export function problemsOf(value: string, field: string): string[] {
  const out: string[] = [];
  if (value === META_CAMPAIGN || value === TIKTOK_CAMPAIGN) return []; // lo completa la plataforma en cada anuncio
  if (!value) return [`Falta ${field}.`];
  if (value !== value.toLowerCase()) out.push(`${field}: usá solo minúsculas.`);
  if (/\s/.test(value)) out.push(`${field}: no puede tener espacios (usá guiones).`);
  if (/[áéíóúñüÁÉÍÓÚÑÜ]/.test(value)) out.push(`${field}: sin acentos ni eñes.`);
  if (/[^a-z0-9\-_]/i.test(value.replace(/[áéíóúñüÁÉÍÓÚÑÜ\s]/g, ""))) out.push(`${field}: solo letras, números y guiones.`);
  if (/[{}]/.test(value)) out.push(`${field}: queda un texto entre llaves sin reemplazar.`);
  return out;
}

export function buildLink(base: string, p: { source: string; medium: string; campaign: string; content?: string }) {
  const q = new URLSearchParams();
  q.set("utm_source", p.source);
  q.set("utm_medium", p.medium);
  q.set("utm_campaign", p.campaign);
  if (p.content) q.set("utm_content", p.content);
  return `${base.replace(/\/$/, "")}/?${q.toString()}`;
}

/** Lee el link que pegó la persona: acepta https (o un dominio sin esquema), sin usuario ni contraseña. */
export function parseUrl(raw: string): URL | null {
  let t = raw.trim();
  if (!t || t.length > 500 || /\s/.test(t)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = "https://" + t;
  try {
    const u = new URL(t);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
    return u;
  } catch {
    return null;
  }
}

/** Arma el link sobre cualquier dirección: conserva lo que ya traía y reemplaza solo las etiquetas utm_. */
export function buildLinkFromUrl(url: string, p: { source: string; medium: string; campaign: string; content?: string }) {
  const u = new URL(url);
  ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => u.searchParams.delete(k));
  u.searchParams.set("utm_source", p.source);
  u.searchParams.set("utm_medium", p.medium);
  u.searchParams.set("utm_campaign", p.campaign);
  if (p.content) u.searchParams.set("utm_content", p.content);
  return u.toString();
}

/** Los parámetros van tal cual (sin codificar), para que la plataforma complete los nombres. */
function buildAutoLink(url: string, params: string) {
  const u = new URL(url);
  ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => u.searchParams.delete(k));
  const base = u.toString();
  return `${base}${base.includes("?") ? "&" : "?"}${params}`;
}
export const buildMetaLink = (url: string) => buildAutoLink(url, META_PARAMS);
export const buildTikTokLink = (url: string) => buildAutoLink(url, TIKTOK_PARAMS);

/** A qué landing pertenece una dirección (por su origen). Si no es de ninguna, se usa el dominio. */
export function landingOf(url: string, landings: { slug: string; url: string; urlsAnteriores?: string[] }[]) {
  const u = new URL(url);
  return landings.find((l) => { try { return [l.url, ...(l.urlsAnteriores ?? [])].some((x) => new URL(x).origin === u.origin); } catch { return false; } })?.slug ?? u.hostname;
}

export const STATUS_UTM: Record<string, string> = { pending: "Pendiente de cargar", active: "En uso", paused: "Pausado", ended: "Terminado" };

/** Redes que tiene cada landing (para ofrecer solo los lugares que corresponden). */
export const LANDING_NETWORKS: Record<string, string[]> = {
  "la-escapada": ["instagram", "tiktok", "youtube", "facebook"],
  "cortado-en-jarrito": ["instagram", "tiktok", "youtube", "spotify", "facebook", "whatsapp"],
  "cortado-home": ["instagram", "tiktok", "youtube", "spotify", "whatsapp"],
  "el-enjambre": ["instagram", "tiktok", "youtube", "spotify", "linkedin", "facebook"],
  "la-comunidad": ["spotify", "youtube", "instagram", "tiktok", "linkedin", "facebook"],
};

/** Lugares que corresponden a una landing: sus redes, más QR y email, que valen para todas. */
export const presetsFor = (landing: string) => PRESETS.filter((p) => ["qr", "email"].includes(p.source) || (LANDING_NETWORKS[landing] ?? []).includes(p.source));

export const SOURCE_NAME: Record<string, string> = {
  instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", spotify: "Spotify",
  linkedin: "LinkedIn", whatsapp: "WhatsApp", email: "Email", qr: "Código QR", meta: "Meta Ads", google: "Google Ads",
};

/** Problemas de un link ya guardado (campaña y contenido), para la columna de revisión. */
export const reviewOf = (campaign: string, content: string) => [...problemsOf(campaign, "La campaña"), ...(content ? problemsOf(content, "El contenido") : [])];
