import { paginaWeb } from "./catalog";

export type WebParams = { landing?: string; range?: string };

/** Período (7, 30 o 90 días, hoy incluido) y página elegida; cualquier otro valor vuelve al valor por defecto. */
export function parseWebParams(p: WebParams) {
  const days = [7, 30, 90].includes(Number(p.range)) ? Number(p.range) : 30;
  const to = new Date();
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  const landing = paginaWeb(p.landing)?.slug;
  return { days, from, to, landing };
}
