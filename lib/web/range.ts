import { LANDINGS, landingBySlug } from "./catalog";

export type Params = { landing?: string; range?: string; robots?: string };

export function parse(p: Params) {
  const days = [7, 30, 90].includes(Number(p.range)) ? Number(p.range) : 30;
  const to = new Date();
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  const landing = landingBySlug(p.landing || "") ? p.landing : undefined;
  /** robots=1 en el link: contar también las visitas que parecen robots (ver lib/web/robots.ts). */
  const incluirRobots = p.robots === "1";
  return { days, from, to, landing, incluirRobots };
}

export const landingOptions = LANDINGS.map((l) => ({ value: l.slug, label: l.name }));
export const nameOf = (slug: string) => landingBySlug(slug)?.name ?? slug;

export const EVENT_LABEL: Record<string, string> = {
  pageview: "Visita",
  scroll: "Scroll",
  click: "Clic en red",
  post_click: "Clic en video",
  whatsapp_click: "Clic en WhatsApp",
  form_submit: "Envío de formulario",
  popup_view: "Pop-up mostrado",
  form_descartado: "Envío descartado (parecía un robot)",
  form_error: "Envío con error",
};

export const STATUS_LABEL: Record<string, string> = { draft: "Borrador", running: "En curso", paused: "Pausado", ended: "Terminado" };

export type WebParams = Params;
export const parseWebParams = parse;
