/** Páginas publicadas (las de Norte-KPI). Solo lo que Pulso necesita para filtrar: identificador y nombre. */
export const PAGINAS_WEB = [
  { slug: "la-escapada", url: "https://landing-la-escapada.netlify.app", name: "La Escapada" },
  { slug: "cortado-en-jarrito", url: "https://landing-cortado-en-jarrito.netlify.app", name: "Cortado en Jarrito" },
  { slug: "cortado-home", url: "https://home-cortado-en-jarrito.netlify.app", name: "Cortado en Jarrito · Home" },
  { slug: "el-enjambre", url: "https://landing-el-enjambre.netlify.app", name: "El Enjambre" },
  { slug: "la-comunidad", url: "https://landing-la-comunidad.netlify.app", name: "La Comunidad" },
] as const;

export const paginaWeb = (slug: string | undefined | null) => PAGINAS_WEB.find((p) => p.slug === slug);
export const nombreDePagina = (slug: string) => paginaWeb(slug)?.name ?? slug;

/** Mismo nombre que en Norte-KPI, para el código migrado tal cual. */
export const LANDINGS: { slug: string; name: string; url: string }[] = [...PAGINAS_WEB];
