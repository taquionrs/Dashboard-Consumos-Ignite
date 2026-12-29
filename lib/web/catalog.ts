// Catálogo: qué landings hay y qué lugares de cada una se pueden testear.
// Los textos por defecto tienen que coincidir con los de sites/<sitio>/app/page.tsx (donde se llama a slot()).

export type SlotType = "text" | "multiline" | "choice";
export type Slot = {
  key: string;
  label: string;
  type: SlotType;
  default: string;
  options?: { value: string; label: string }[];
  help?: string;
};
export type Goal = { event: GoalEvent; target?: string; label: string };
export type GoalEvent = "any_click" | "click" | "post_click" | "whatsapp_click" | "form_submit" | "scroll";
export type Zone = { key: string; label: string };
/**
 * Tipo de página. Una LANDING es de campaña: corta, una sola acción (sumarse). Una HOME es el lugar al que vuelve la
 * comunidad: contenido de la semana, barrios, encuentros y alta. Se crean y se editan por separado.
 */
export type TipoPagina = "landing" | "home";
/** Destacadas: las páginas que las usan y la lista de barrios para clasificar cada publicación (vacía = sin barrios). */
export type ConfigDestacadas = { barrios: string[] };
export type Landing = { slug: string; name: string; url: string; urlsAnteriores?: string[]; tipo: TipoPagina; slots: Slot[]; goals: Goal[]; zones: Zone[]; crm?: boolean; popup?: boolean; redes?: boolean; destacadas?: ConfigDestacadas };

/**
 * Páginas con Destacadas (por slug). Cada una lee las publicaciones de SU cuenta de Instagram (ver lib/instagram.ts).
 * Lista de barrios de Cortado en Jarrito: la de la maqueta de la home (11); a confirmar con Vane.
 */
const DESTACADAS: Record<string, ConfigDestacadas> = {
  "cortado-en-jarrito": {
    barrios: ["San Telmo", "Caballito", "Palermo", "Saavedra", "Monserrat", "Parque Patricios", "Villa Devoto", "Boedo", "Belgrano", "Núñez", "Agronomía"],
  },
};

export const TIPOS: Record<TipoPagina, { singular: string; plural: string; ruta: string; resumen: string }> = {
  landing: { singular: "Landing", plural: "Landings", ruta: "/landings", resumen: "Páginas de campaña: cortas, con una sola acción, para recibir a quien llega de un anuncio." },
  home: { singular: "Home", plural: "Homes", ruta: "/homes", resumen: "Páginas de comunidad: las historias de la semana, los barrios, los encuentros y el alta." },
};

/**
 * Qué tipo es cada página (por slug). Lo que no figure acá es una landing. Para pasar una página a home basta con
 * agregarla acá: aparece en Homes y deja de aparecer en Landings, sin tocar nada más.
 */
const TIPO_DE: Record<string, TipoPagina> = { "cortado-home": "home" };

/** Landings cuyo slug es también un cliente del CRM de comunidades (crm_comunidades_v2.cliente.slug): ahí se pueden copiar las altas. */
const CRM_CLIENTES = ["cortado-en-jarrito", "cortado-home"];
/** Páginas cuya landing real sabe mostrar formularios como pop-up. Se suma una acá recién cuando su sitio lo implementa. */
const POPUP_LANDINGS = ["cortado-en-jarrito", "cortado-home"];
/** Páginas cuya landing real muestra “Lo más visto en redes” y lee su configuración (clave __redes). */
const REDES_LANDINGS = ["cortado-en-jarrito", "cortado-home", "la-escapada", "el-enjambre", "la-comunidad"];

/** Zonas de cada landing donde se pueden soltar bloques (formularios). Tienen que coincidir con los <Zone> de sites/<sitio>/app/page.tsx. */
const ZONES: Record<string, Zone[]> = {
  "la-escapada": [
    { key: "despues_de_botones", label: "Después de los botones" },
    { key: "despues_de_videos", label: "Después de los videos" },
    { key: "antes_del_pie", label: "Antes del pie de página" },
  ],
  "cortado-en-jarrito": [
    { key: "despues_del_inicio", label: "Después del inicio" },
    { key: "despues_de_barrios", label: "Después de los barrios" },
    { key: "despues_de_redes", label: "Después de las redes" },
  ],
  "cortado-home": [
    { key: "despues_del_inicio", label: "Después del inicio" },
    { key: "despues_de_historias", label: "Después de las historias" },
    { key: "despues_de_encuentros", label: "Después de los encuentros" },
  ],
  "el-enjambre": [
    { key: "despues_del_inicio", label: "Después del inicio" },
    { key: "despues_de_redes", label: "Después de las redes" },
    { key: "antes_del_pie", label: "Antes del pie de página" },
  ],
  "la-comunidad": [
    { key: "despues_del_inicio", label: "Después del inicio" },
    { key: "despues_de_redes", label: "Después de las redes" },
    { key: "antes_del_pie", label: "Antes del pie de página" },
  ],
};

const ORDEN: Slot = {
  key: "orden_redes",
  label: "Orden de los botones de redes",
  type: "choice",
  default: "normal",
  options: [
    { value: "normal", label: "Orden actual" },
    { value: "reverse", label: "Orden invertido" },
  ],
  help: "Prueba si el primer botón recibe más clics que el último.",
};

const BASE_GOALS: Goal[] = [
  { event: "any_click", label: "Cualquier clic en un botón" },
  { event: "scroll", target: "50", label: "Llega a la mitad de la página" },
  { event: "scroll", target: "100", label: "Llega al final de la página" },
];

const BASE_LANDINGS: Omit<Landing, "zones" | "crm" | "tipo">[] = [
  {
    slug: "la-escapada",
    name: "La Escapada",
    url: "https://laescapada.com.ar",
    urlsAnteriores: ["https://landing-la-escapada.netlify.app"], // para reconocer los enlaces ya creados
    slots: [
      { key: "hero_tagline", label: "Frase principal del inicio", type: "multiline", default: "Hay una escapada\nesperándote más cerca\nde lo que vos pensás.", help: "Una línea por renglón." },
      { key: "kicker", label: "Título sobre los botones", type: "text", default: "Tu próxima escapada empieza acá" },
      { key: "frase_2", label: "Frase 2 del inicio (rota con la principal)", type: "multiline", default: "Más cerca\nde lo que pensás.", help: "Una línea por renglón. Provisoria: a validar con Cuentas." },
      { key: "frase_3", label: "Frase 3 del inicio (rota con la principal)", type: "multiline", default: "Escaparse también es\ndescubrir tu propia provincia.", help: "Una línea por renglón. Provisoria: a validar con Cuentas." },
      { key: "videos_titulo", label: "Título de la sección de capítulos", type: "text", default: "Últimos capítulos" },
      { key: "videos_visible", label: "Sección de últimos capítulos", help: "Mostrar u ocultar los últimos capítulos de YouTube.", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "pie_firma", label: "Firma del pie de página", type: "text", default: "Hecho por", help: "El logo de Taquion va fijo a su lado." },
      { key: "pie_handle", label: "Usuario en el pie de página", type: "text", default: "@laescapadaok" },
      ORDEN,
      { key: "hint_youtube", label: "Descripción del botón de YouTube", type: "text", default: "¡Escapate con nosotros!" },
      { key: "hint_tiktok", label: "Descripción del botón de TikTok", type: "text", default: "Escapadas en un ratito" },
      { key: "hint_instagram", label: "Descripción del botón de Instagram", type: "text", default: "Postales y novedades" },
      { key: "hint_facebook", label: "Descripción del botón de Facebook", type: "text", default: "Sumate a la comunidad" },
      { key: "posteos_titulo", label: "Título de “Lo más visto en redes”", type: "text", default: "Lo más visto en redes", help: "Título de la sección con el contenido que mejor rinde en cada red." },
    ],
    goals: [
      ...BASE_GOALS,
      { event: "click", target: "youtube", label: "Clic en YouTube" },
      { event: "click", target: "tiktok", label: "Clic en TikTok" },
      { event: "click", target: "instagram", label: "Clic en Instagram" },
      { event: "click", target: "facebook", label: "Clic en Facebook" },
      { event: "post_click", label: "Clic en un video" },
    ],
  },
  {
    slug: "cortado-en-jarrito",
    name: "Cortado en Jarrito",
    url: "https://cortadoenjarrito.com.ar",
    urlsAnteriores: ["https://landing-cortado-en-jarrito.netlify.app"], // para reconocer los enlaces ya creados
    slots: [
      { key: "hero_titulo", label: "Título del inicio", type: "multiline", default: "Las historias\nde las personas\nde cada barrio", help: "Una línea por renglón (se muestran tres)." },
      { key: "hero_bajada", label: "Bajada bajo el título", type: "text", default: "Sumate a la comunidad de WhatsApp de tu barrio" },
      { key: "hero_sello", label: "Sello sobre el título", type: "text", default: "Entrevistas en la calle" },
      { key: "frase_1", label: "Frase 1 del inicio (claim)", type: "text", default: "La medida justa para contar historias." },
      { key: "frase_2", label: "Frase 2 del inicio", type: "text", default: "La ciudad se cuenta desde las personas." },
      { key: "frase_3", label: "Frase 3 del inicio", type: "text", default: "Todos tenemos una historia para contar." },
      { key: "frase_4", label: "Frase 4 del inicio", type: "text", default: "Buenos Aires está lleno de historias." },
      { key: "frase_5", label: "Frase 5 del inicio", type: "text", default: "Una pregunta y alguien con ganas de responderla." },
      { key: "barrios_visible", label: "Sección de barrios (links a WhatsApp)", help: "Ocultarla deja de mostrar los botones de cada barrio, que llevan a WhatsApp y al flujo de ManyChat.", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "barrios_titulo", label: "Título sobre los barrios", type: "text", default: "¿De qué barrio sos?" },
      { key: "cta_barrio", label: "Texto del botón de cada barrio", type: "text", default: "Sumate por WhatsApp", help: "El mensaje que llega por WhatsApp no cambia." },
      { key: "redes_titulo", label: "Título sobre las redes", type: "text", default: "Seguinos" },
      { key: "hint_instagram", label: "Descripción del botón de Instagram", type: "text", default: "Las historias de la calle" },
      { key: "hint_tiktok", label: "Descripción del botón de TikTok", type: "text", default: "Charlas en la calle, en un ratito" },
      { key: "hint_youtube", label: "Descripción del botón de YouTube", type: "text", default: "Las entrevistas completas" },
      { key: "hint_spotify", label: "Descripción del botón de Spotify", type: "text", default: "Escuchalo donde quieras" },
      { key: "hint_facebook", label: "Descripción del botón de Facebook", type: "text", default: "Sumate a la comunidad" },
      { key: "posteos_titulo", label: "Título de “Lo más visto en redes”", type: "text", default: "Lo más visto en redes", help: "Título de la sección con el contenido que mejor rinde en cada red." },
    ],
    goals: [
      ...BASE_GOALS,
      { event: "form_submit", label: "Completa un formulario" },
      { event: "whatsapp_click", label: "Clic en WhatsApp (cualquier barrio)" },
      { event: "whatsapp_click", target: "palermo", label: "Clic en WhatsApp de Palermo" },
      { event: "whatsapp_click", target: "villa-devoto", label: "Clic en WhatsApp de Villa Devoto" },
      { event: "whatsapp_click", target: "boedo", label: "Clic en WhatsApp de Boedo" },
      { event: "click", target: "instagram", label: "Clic en Instagram" },
      { event: "click", target: "tiktok", label: "Clic en TikTok" },
      { event: "click", target: "youtube", label: "Clic en YouTube" },
      { event: "click", target: "spotify", label: "Clic en Spotify" },
      { event: "click", target: "facebook", label: "Clic en Facebook" },
    ],
  },
  {
    slug: "cortado-home",
    name: "Cortado en Jarrito · Home",
    url: "https://home-cortado-en-jarrito.netlify.app",
    slots: [
      { key: "boceto_visible", label: "Cartel “Versión de prueba” arriba de todo", help: "Ocultalo cuando la home tenga contenido real.", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "hero_sello", label: "Sello sobre el título", type: "text", default: "Entrevistas en la calle" },
      { key: "hero_semana", label: "Semana en curso", type: "text", default: "Semana del 7 dic al 13 dic" },
      { key: "hero_titulo", label: "Título del inicio", type: "multiline", default: "Las historias\nde la semana", help: "Dos renglones: el segundo se muestra en azul." },
      { key: "hero_bajada", label: "Bajada bajo el título", type: "text", default: "Historias de Buenos Aires, contadas por su gente" },
      { key: "hero_cta", label: "Texto del botón principal", type: "text", default: "Sumate a tu barrio" },
      { key: "benef_visible", label: "Sección de beneficios", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "benef_titulo", label: "Beneficios: título", type: "text", default: "Sumate y obtené beneficios" },
      { key: "benef_bajada", label: "Beneficios: bajada", type: "text", default: "Gratis. Elegís qué recibir y te das de baja cuando quieras." },
      { key: "benef_cta", label: "Beneficios: texto del botón", type: "text", default: "Quiero mis beneficios →" },
      { key: "benef_1_t", label: "Beneficio 1: título", type: "text", default: "Un café de regalo" },
      { key: "benef_1_d", label: "Beneficio 1: descripción", type: "text", default: "En un bar adherido de tu barrio, apenas te sumás." },
      { key: "benef_2_t", label: "Beneficio 2: título", type: "text", default: "Descuentos" },
      { key: "benef_2_d", label: "Beneficio 2: descripción", type: "text", default: "En comercios del barrio, solo para la comunidad." },
      { key: "benef_3_t", label: "Beneficio 3: título", type: "text", default: "Premios y eventos" },
      { key: "benef_3_d", label: "Beneficio 3: descripción", type: "text", default: "Respondé encuestas, sumá puntos y ganá un evento para tu barrio." },
      { key: "historias_visible", label: "Sección “Todas las historias”", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "historias_titulo", label: "Historias: título", type: "text", default: "Todas las historias" },
      { key: "encuentros_visible", label: "Sección de próximos encuentros", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "encuentros_titulo", label: "Encuentros: título", type: "text", default: "Próximos encuentros" },
      { key: "encuentros_bajada", label: "Encuentros: bajada", type: "text", default: "Anotarte te guarda el lugar: así sabemos quién viene a cada encuentro." },
      { key: "encuentro_cta", label: "Encuentros: texto del botón", type: "text", default: "Me anoto", help: "Lleva al grupo de WhatsApp del barrio." },
      { key: "sumate_visible", label: "Sección “Sumate a tu barrio”", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      { key: "sumate_sello", label: "Sumate: sello", type: "text", default: "• Un café de regalo" },
      { key: "sumate_titulo", label: "Sumate: título", type: "text", default: "Sumate a tu barrio" },
      { key: "sumate_bajada", label: "Sumate: bajada", type: "multiline", default: "Un solo registro y elegís cómo estar: el grupo de WhatsApp de tu barrio, la newsletter de los lunes y los avisos de eventos." },
      { key: "sumate_paso", label: "Sumate: pregunta del barrio", type: "text", default: "¿De qué barrio sos?" },
      { key: "posteos_titulo", label: "Título de “Lo más visto en redes”", type: "text", default: "Lo más visto en redes", help: "Título de la sección con el contenido que mejor rinde en cada red." },
    ],
    goals: [
      ...BASE_GOALS,
      { event: "form_submit", label: "Completa un formulario" },
      { event: "whatsapp_click", label: "Clic en WhatsApp (cualquier barrio)" },
      { event: "whatsapp_click", target: "palermo", label: "Clic en WhatsApp de Palermo" },
      { event: "whatsapp_click", target: "villa-devoto", label: "Clic en WhatsApp de Villa Devoto" },
      { event: "whatsapp_click", target: "boedo", label: "Clic en WhatsApp de Boedo" },
      { event: "click", target: "instagram", label: "Clic en Instagram" },
      { event: "click", target: "tiktok", label: "Clic en TikTok" },
      { event: "click", target: "youtube", label: "Clic en YouTube" },
      { event: "click", target: "spotify", label: "Clic en Spotify" },
    ],
  },
  {
    slug: "el-enjambre",
    name: "El Enjambre",
    url: "https://elenjambre.com.ar",
    urlsAnteriores: ["https://landing-el-enjambre.netlify.app"], // para reconocer los enlaces ya creados
    slots: [
      { key: "hero_lead", label: "Frase del inicio", type: "text", default: "Una conversación más humana sobre la IA." },
      { key: "hero_cta", label: "Texto sobre los íconos de redes", type: "text", default: "Seguinos, sumate al Enjambre" },
      { key: "frase_1", label: "Manifiesto: frase 1", type: "text", default: "El mejor prompt sigue siendo una buena conversación." },
      { key: "frase_2", label: "Manifiesto: frase 2", type: "text", default: "Ninguna abeja tiene el mapa. Y sin embargo, el enjambre siempre sabe a dónde ir." },
      { key: "frase_3", label: "Manifiesto: frase 3", type: "text", default: "La inteligencia nunca fue de uno solo." },
      { key: "frase_4", label: "Manifiesto: frase 4", type: "text", default: "'No sé' es una respuesta válida. A veces, la mejor." },
      { key: "frase_5", label: "Manifiesto: frase 5", type: "text", default: "Nadie sabe todo. Juntos sabemos a dónde ir." },
      { key: "nace_texto", label: "Manifiesto: texto de por qué nace", type: "text", default: "Nacimos para conversar sobre cómo la IA está cambiando la forma en la que trabajamos, lideramos y vivimos." },
      { key: "hosts_titulo", label: "Título del bloque de hosts", type: "text", default: "lo hacen", help: "Va después de la palabra fija “Quiénes”." },
      ORDEN,
    ],
    goals: [
      ...BASE_GOALS,
      { event: "click", target: "instagram", label: "Clic en Instagram" },
      { event: "click", target: "tiktok", label: "Clic en TikTok" },
      { event: "click", target: "youtube", label: "Clic en YouTube" },
      { event: "click", target: "spotify", label: "Clic en Spotify" },
      { event: "click", target: "linkedin", label: "Clic en LinkedIn" },
    ],
  },
  {
    slug: "la-comunidad",
    name: "La Comunidad",
    url: "https://landing-la-comunidad.netlify.app",
    slots: [
      { key: "hero_titulo", label: "Título del inicio", type: "multiline", default: "Te esperamos\njunto al fuego.", help: "Una línea por renglón." },
      { key: "hero_claim", label: "Segunda línea del claim", type: "text", default: "La comunidad de las comunidades." },
      { key: "hero_body", label: "Texto bajo el título", type: "multiline", default: "Sumate a la comunidad que entiende\nel mundo desde las personas,\nno desde los algoritmos.", help: "Una línea por renglón." },
      { key: "redes_eyebrow", label: "Título sobre las redes", type: "text", default: "Escuchá y mirá" },
      { key: "videos_eyebrow", label: "Título de la sección de capítulos", type: "text", default: "Últimos capítulos" },
      { key: "frase_1", label: "Slider: frase 1", type: "text", default: "Vivimos en un mundo, pero habitamos miles de comunidades." },
      { key: "frase_2", label: "Slider: frase 2", type: "text", default: "Conectar personas es networking. Conectar comunidades es construir confianza." },
      { key: "frase_3", label: "Slider: frase 3", type: "text", default: "Un lugar para entendernos y escuchar lo que vos tenés para decir." },
      { key: "videos_visible", label: "Sección de últimos capítulos", help: "Mostrar u ocultar los últimos capítulos de YouTube.", type: "choice", default: "si", options: [{ value: "si", label: "Mostrar" }, { value: "no", label: "Ocultar" }] },
      ORDEN,
      { key: "hint_spotify", label: "Descripción del botón de Spotify", type: "text", default: "Escuchalo donde quieras" },
      { key: "hint_youtube", label: "Descripción del botón de YouTube", type: "text", default: "Episodios completos" },
      { key: "hint_instagram", label: "Descripción del botón de Instagram", type: "text", default: "Factos de comunidades" },
      { key: "hint_tiktok", label: "Descripción del botón de TikTok", type: "text", default: "Clips cortos" },
      { key: "hint_linkedin", label: "Descripción del botón de LinkedIn", type: "text", default: "Para quienes trabajan en comunidades" },
      { key: "hint_facebook", label: "Descripción del botón de Facebook", type: "text", default: "Sumate a la fogata" },
      { key: "posteos_eyebrow", label: "Rótulo de “Lo más visto en redes”", type: "text", default: "Lo más visto en redes", help: "Título de la sección con el contenido que mejor rinde en cada red." },
    ],
    goals: [
      ...BASE_GOALS,
      { event: "click", target: "spotify", label: "Clic en Spotify" },
      { event: "click", target: "youtube", label: "Clic en YouTube" },
      { event: "click", target: "instagram", label: "Clic en Instagram" },
      { event: "post_click", label: "Clic en un video" },
    ],
  },
];

/**
 * Las direcciones de las landings se pueden cambiar sin tocar el código con la variable LANDING_URLS, por ejemplo
 * LANDING_URLS='{"la-escapada":"https://escapada.taquion.com.ar"}'. Sirve para la migración a Netlify, para
 * dominios propios y para probar con las landings en tu PC.
 */
const URL_OVERRIDES: Record<string, string> = (() => {
  try {
    return JSON.parse(process.env.LANDING_URLS || "{}");
  } catch {
    return {};
  }
})();
export const LANDINGS: Landing[] = BASE_LANDINGS.map((l) => ({ ...l, tipo: TIPO_DE[l.slug] ?? "landing", destacadas: DESTACADAS[l.slug], url: URL_OVERRIDES[l.slug] || l.url, zones: ZONES[l.slug] ?? [], crm: CRM_CLIENTES.includes(l.slug), popup: POPUP_LANDINGS.includes(l.slug), redes: REDES_LANDINGS.includes(l.slug) }));

export const paginasDeTipo = (tipo: TipoPagina) => LANDINGS.filter((l) => l.tipo === tipo);
export const landingBySlug = (slug: string) => LANDINGS.find((l) => l.slug === slug);
export const slotOf = (landing: string, key: string) => landingBySlug(landing)?.slots.find((s) => s.key === key);

export const goalLabel = (landing: string, event: string, target?: string | null) => {
  const g = landingBySlug(landing)?.goals.find((x) => x.event === event && (x.target ?? "") === (target ?? ""));
  return g?.label ?? `${event}${target ? ` · ${target}` : ""}`;
};

export const goalValue = (g: Goal) => `${g.event}|${g.target ?? ""}`;

/** Grupo de un lugar editable, para ordenarlo en el editor. */
export const groupOf = (s: Slot) => (s.key.startsWith("hint_") ? "Descripción de cada botón" : s.type === "choice" ? "Ajustes" : "Textos");
export const GROUP_ORDER = ["Textos", "Descripción de cada botón", "Ajustes"];

/** Dirección para ver la landing dentro del editor (sin registrar visitas). */
export const previewUrl = (base: string, mode: "preview" | "edit") => `${base.replace(/\/$/, "")}/?${mode}=1`;

// --- Lo que usan las pantallas de Pulso ya migradas (Origen, Eventos, Links) ---
export const PAGINAS_WEB: { slug: string; name: string; url: string; urlsAnteriores?: string[] }[] = LANDINGS.map((l) => ({ slug: l.slug, name: l.name, url: l.url, urlsAnteriores: l.urlsAnteriores }));
export const paginaWeb = (slug: string | undefined | null) => PAGINAS_WEB.find((p) => p.slug === slug);
export const nombreDePagina = (slug: string) => paginaWeb(slug)?.name ?? slug;
