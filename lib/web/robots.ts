// Visitas que parecen robots: se dejan afuera de Resumen, Origen y Embudo (con un aviso y la opción de incluirlas).
//
// Criterio, medido el 2026-12-16 en los eventos reales: hay visitas desde EE. UU. (el 37 % de los visitantes de 30 días) que entran de
// a una a las 5 landings en pocos segundos, a la misma hora todos los días (~15:50 UTC), sin origen ni etiquetas, siempre desde computadora,
// y llegan a hacer scroll (o sea, ejecutan la página como un navegador real). Son un monitor o un rastreador automático, no público.
// Una persona de verdad que viene de un anuncio o de Instagram trae etiquetas utm_ o página de origen, así que no cae en esta regla.
//
// Regla (por visitante, sobre TODOS sus eventos): país EE. UU. + computadora + sin utm_ + sin página de origen.
import type { EventRow } from "./types";

const idDe = (e: EventRow) => e.visitor_id || e.session_id || "";

const sinOrigen = (e: EventRow) => !e.utm_source && !e.utm_medium && !e.utm_campaign && !e.referrer;

/** ¿Todos los eventos de este visitante tienen pinta de robot? */
export function parecenRobot(eventos: EventRow[]): boolean {
  return eventos.length > 0 && eventos.every((e) => e.country === "US" && e.device === "desktop" && sinOrigen(e));
}

/** Separa los eventos de visitantes que parecen robots. Los eventos sin identificar (sin visitor_id ni session_id) no se tocan. */
export function separarRobots(events: EventRow[]): { limpios: EventRow[]; robots: number; eventosRobots: number } {
  const porVisitante = new Map<string, EventRow[]>();
  for (const e of events) {
    const id = idDe(e);
    if (!id) continue;
    (porVisitante.get(id) ?? porVisitante.set(id, []).get(id)!).push(e);
  }
  const fuera = new Set<string>();
  for (const [id, lista] of porVisitante) if (parecenRobot(lista)) fuera.add(id);
  if (fuera.size === 0) return { limpios: events, robots: 0, eventosRobots: 0 };
  const limpios = events.filter((e) => !fuera.has(idDe(e)));
  return { limpios, robots: fuera.size, eventosRobots: events.length - limpios.length };
}
