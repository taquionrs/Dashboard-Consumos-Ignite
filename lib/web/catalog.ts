/** Páginas publicadas (las de Norte-KPI). Solo lo que Pulso necesita para filtrar: identificador y nombre. */
export const PAGINAS_WEB = [
  { slug: "la-escapada", name: "La Escapada" },
  { slug: "cortado-en-jarrito", name: "Cortado en Jarrito" },
  { slug: "cortado-home", name: "Cortado en Jarrito · Home" },
  { slug: "el-enjambre", name: "El Enjambre" },
  { slug: "la-comunidad", name: "La Comunidad" },
] as const;

export const paginaWeb = (slug: string | undefined | null) => PAGINAS_WEB.find((p) => p.slug === slug);
export const nombreDePagina = (slug: string) => paginaWeb(slug)?.name ?? slug;
