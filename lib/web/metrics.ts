// Cuentas sobre los eventos. Un "visitante" es un visitor_id distinto (cookie propia de cada landing).
import { bayes, compare, fmtPoints, fmtProb, sampleSize } from "./stats";
import type { EventRow, Experiment } from "./types";

export const CLICK_EVENTS = ["click", "post_click", "whatsapp_click"];
const vid = (e: EventRow) => e.visitor_id || e.session_id || "";
const uniq = (list: EventRow[]) => new Set(list.map(vid).filter(Boolean));
const isClick = (e: EventRow) => CLICK_EVENTS.includes(e.event);

export function summary(events: EventRow[]) {
  const views = events.filter((e) => e.event === "pageview");
  const visitors = uniq(views.length ? views : events);
  const clicks = events.filter(isClick);
  const clickVisitors = uniq(clicks);
  const scroll = (p: string) => uniq(events.filter((e) => e.event === "scroll" && e.target === p));
  const v = visitors.size;
  return {
    visitors: v,
    pageviews: views.length,
    clicks: clicks.length,
    clickVisitors: clickVisitors.size,
    conversion: v ? clickVisitors.size / v : null,
    scroll50: v ? scroll("50").size / v : null,
    scroll100: v ? scroll("100").size / v : null,
    mobileShare: views.length ? views.filter((e) => e.device === "mobile").length / views.length : null,
  };
}

export function byDay(events: EventRow[], from: Date, to: Date) {
  const days: { day: string; visitors: number; clicks: number }[] = [];
  const buckets = new Map<string, EventRow[]>();
  for (const e of events) {
    const d = e.created_at.slice(0, 10);
    (buckets.get(d) ?? buckets.set(d, []).get(d)!).push(e);
  }
  for (let t = new Date(from); t <= to; t = new Date(t.getTime() + 86400000)) {
    const d = t.toISOString().slice(0, 10);
    const list = buckets.get(d) ?? [];
    const views = list.filter((e) => e.event === "pageview");
    days.push({ day: d, visitors: uniq(views).size, clicks: list.filter(isClick).length });
  }
  return days;
}

export function byTarget(events: EventRow[]) {
  const m = new Map<string, { event: string; target: string; clicks: number; people: Set<string> }>();
  for (const e of events.filter(isClick)) {
    const k = `${e.event}|${e.target ?? ""}`;
    const row = m.get(k) ?? { event: e.event, target: e.target ?? "—", clicks: 0, people: new Set<string>() };
    row.clicks++;
    if (vid(e)) row.people.add(vid(e));
    m.set(k, row);
  }
  return [...m.values()].map((r) => ({ event: r.event, target: r.target, clicks: r.clicks, people: r.people.size })).sort((a, b) => b.clicks - a.clicks);
}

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
  return [...rows.values()].map((r) => ({ ...r, conversion: r.visitors ? r.clickers / r.visitors : null })).sort((a, b) => b.visitors - a.visitors);
}

export function funnel(events: EventRow[]) {
  const entered = uniq(events.filter((e) => e.event === "pageview"));
  const scrolled = uniq(events.filter((e) => e.event === "scroll" && (e.target === "50" || e.target === "75" || e.target === "100")));
  const clicked = uniq(events.filter(isClick));
  return [
    { label: "Entraron a la landing", n: entered.size },
    { label: "Llegaron a la mitad", n: scrolled.size },
    { label: "Tocaron algún botón", n: clicked.size },
  ];
}

/**
 * Del formulario a las dos conversiones: completar el formulario y, en las comunidades con grupo, entrar al grupo de WhatsApp.
 * form_view y form_start se miden desde el 30/12/2026: antes de esa fecha solo hay envíos.
 */
export function formFunnel(events: EventRow[]) {
  // Los envíos se guardaban desde antes: se cuenta todo desde la primera vista, para comparar el mismo tramo.
  const desde = events.filter((e) => e.event === "form_view").map((e) => e.created_at).sort()[0];
  if (!desde) return [];
  const medidos = events.filter((e) => e.created_at >= desde);
  const de = (name: string) => uniq(medidos.filter((e) => e.event === name)).size;
  const vistos = de("form_view");
  const steps = [
    { label: "Vieron el formulario", n: vistos },
    { label: "Empezaron a completarlo", n: de("form_start") },
    { label: "Lo enviaron (conversión 1)", n: de("form_submit") },
  ];
  const grupo = de("grupo_wsp_click");
  if (grupo) steps.push({ label: "Tocaron entrar al grupo (conversión 2)", n: grupo });
  return steps;
}

export function byCountry(events: EventRow[]) {
  const m = new Map<string, Set<string>>();
  for (const e of events.filter((x) => x.event === "pageview")) {
    const c = e.country || "—";
    (m.get(c) ?? m.set(c, new Set()).get(c)!).add(vid(e));
  }
  return [...m.entries()].map(([country, s]) => ({ country, visitors: s.size })).sort((a, b) => b.visitors - a.visitors).slice(0, 8);
}

// ---------- Tests A/B ----------
export function hitGoal(e: EventRow, goalEvent: string, goalTarget?: string | null): boolean {
  if (goalEvent === "any_click") return isClick(e);
  if (goalEvent === "scroll") return e.event === "scroll" && Number(e.target) >= Number(goalTarget || 50);
  if (e.event !== goalEvent) return false;
  return goalTarget ? e.target === goalTarget : true;
}

export type VariantResult = {
  name: string;
  value: string;
  visitors: number;
  conversions: number;
  rate: number | null;
  lift: number | null;
  /** Probabilidad de ser mejor que la original (enfoque bayesiano). */
  prob: number | null;
  /** Pérdida esperada de elegir esta versión, en proporción de conversión. */
  loss: number | null;
  isControl: boolean;
};

export type Eta =
  | { state: "done" }
  | { state: "early" }
  | { state: "paused" }
  | { state: "stalled" }
  | { state: "ended" }
  | { state: "estimate"; days: number; date: Date; perDay: number };

/**
 * Cuánto falta para llegar a las visitas recomendadas, a este ritmo. Se usa la versión que menos visitantes recibe
 * (es la que tarda más) y el promedio diario desde que arrancó el test.
 */
export function eta(exp: Experiment, minVisitors: number, needed: number, now = new Date()): Eta {
  if (exp.status === "ended") return { state: "ended" };
  if (minVisitors >= needed) return { state: "done" };
  if (exp.status === "paused") return { state: "paused" };
  if (!exp.started_at) return { state: "early" };
  const elapsedDays = (now.getTime() - new Date(exp.started_at).getTime()) / 86400000;
  if (elapsedDays < 1 || minVisitors < 30) return { state: "early" };
  const perDay = minVisitors / elapsedDays;
  if (perDay <= 0) return { state: "stalled" };
  const days = Math.max(1, Math.ceil((needed - minVisitors) / perDay));
  return { state: "estimate", days, perDay, date: new Date(now.getTime() + days * 86400000) };
}

export function experimentResults(exp: Experiment, events: EventRow[]) {
  const mine = events.filter((e) => e.experiment === exp.key);
  const rows: VariantResult[] = exp.variants.map((v, i) => {
    const list = mine.filter((e) => e.variant === v.name);
    const visitors = uniq(list).size;
    const conv = new Set(list.filter((e) => hitGoal(e, exp.goal_event, exp.goal_target)).map(vid).filter(Boolean)).size;
    return { name: v.name, value: v.value, visitors, conversions: conv, rate: visitors ? conv / visitors : null, lift: null, prob: null, loss: null, isControl: i === 0 };
  });
  const a = rows[0];
  for (const r of rows.slice(1)) {
    r.lift = compare(a.conversions, a.visitors, r.conversions, r.visitors).lift;
    const b = bayes(a.conversions, a.visitors, r.conversions, r.visitors);
    r.prob = b.probBest;
    r.loss = b.expectedLoss;
  }
  const needed = sampleSize(a.rate ?? 0);
  const minVisitors = Math.min(...rows.map((r) => r.visitors));
  return { rows, needed, minVisitors, progress: Math.min(1, minVisitors / needed), eta: eta(exp, minVisitors, needed) };
}

/** Frase en lenguaje simple sobre cómo va el test, según la probabilidad de que la versión nueva sea mejor. */
export function verdict(exp: Experiment, res: ReturnType<typeof experimentResults>): { tone: "wait" | "lean" | "win" | "flat"; text: string } {
  const challengers = res.rows.slice(1);
  // La que más probabilidad tiene de ganar; si ninguna, la que más probabilidad tiene de perder.
  const best = [...challengers].sort((x, y) => Math.abs((y.prob ?? 0.5) - 0.5) - Math.abs((x.prob ?? 0.5) - 0.5))[0];
  if (!best || best.prob == null || res.minVisitors < 30) return { tone: "wait", text: "Todavía hay muy pocas visitas para decir algo. Dejá correr el test." };
  const p = best.prob;
  const enough = res.progress >= 1;
  const loss = fmtPoints(best.loss);
  const pc = fmtProb(p);
  const pl = fmtProb(1 - p);
  if (p >= 0.95 && enough) {
    return { tone: "win", text: `La variante ${best.name} gana: tiene ${pc} de probabilidad de ser mejor que la original. Si te quedás con ella y te equivocás, perdés en promedio ${loss} de conversión.` };
  }
  if (p <= 0.05 && enough) {
    return { tone: "win", text: `La original gana: la variante ${best.name} tiene solo ${pc} de probabilidad de ser mejor (${pl} de que sea peor).` };
  }
  if (p >= 0.9) {
    return { tone: "lean", text: `La variante ${best.name} va ganando: ${pc} de probabilidad de ser mejor.${enough ? "" : ` Todavía hay menos visitas de las recomendadas (unas ${res.needed.toLocaleString("es-AR")} por versión): con pocas visitas los resultados suelen exagerar.`} Si la elegís y te equivocás, perdés en promedio ${loss} de conversión. Conviene seguir hasta llegar a las visitas recomendadas.` };
  }
  if (p <= 0.1) {
    return { tone: "lean", text: `La variante ${best.name} va perdiendo: solo ${pc} de probabilidad de ser mejor que la original.${enough ? "" : " Conviene seguir hasta llegar a las visitas recomendadas antes de descartarla."}` };
  }
  if (enough) return { tone: "flat", text: "Ya hay visitas suficientes y no se ve una diferencia clara: las dos versiones rinden parecido. Podés terminar el test y quedarte con la original." };
  return { tone: "wait", text: `Todavía no hay una diferencia clara (la variante ${best.name} tiene ${pc} de probabilidad de ser mejor). Faltan visitas para estar seguros.` };
}
