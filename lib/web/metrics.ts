// Origen del tráfico. Misma cuenta que Norte-KPI (PR de origen: Landing-taquion #26): un "visitante" es un visitor_id distinto.
import type { EventRow } from "./types";

export const CLICK_EVENTS = ["click", "post_click", "whatsapp_click"];
const vid = (e: EventRow) => e.visitor_id || e.session_id || "";
const isClick = (e: EventRow) => CLICK_EVENTS.includes(e.event);

export function bySource(events: EventRow[]) {
  const people = new Map<string, EventRow[]>();
  for (const e of events) {
    const id = vid(e);
    if (!id) continue;
    (people.get(id) ?? people.set(id, []).get(id)!).push(e);
  }
  const rows = new Map<string, { source: string; medium: string; campaign: string; visitors: number; clickers: number }>();
  for (const list of people.values()) {
    const first = list.find((e) => e.utm_source || e.utm_medium || e.utm_campaign) ?? list[0];
    const source = first.utm_source || "directo / sin etiqueta";
    const medium = first.utm_medium || "—";
    const campaign = first.utm_campaign || "—";
    const k = `${source}|${medium}|${campaign}`;
    const r = rows.get(k) ?? { source, medium, campaign, visitors: 0, clickers: 0 };
    r.visitors++;
    if (list.some(isClick)) r.clickers++;
    rows.set(k, r);
  }
  return [...rows.values()]
    .map((r) => ({ ...r, conversion: r.visitors ? r.clickers / r.visitors : null }))
    .sort((a, b) => b.visitors - a.visitors);
}

export function byCountry(events: EventRow[]) {
  const m = new Map<string, Set<string>>();
  for (const e of events.filter((x) => x.event === "pageview")) {
    const c = e.country || "—";
    (m.get(c) ?? m.set(c, new Set()).get(c)!).add(vid(e));
  }
  return [...m.entries()].map(([country, s]) => ({ country, visitors: s.size })).sort((a, b) => b.visitors - a.visitors).slice(0, 8);
}

export const pct = (x: number | null | undefined, digits = 1) =>
  x == null || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits).replace(".", ",")} %`;
