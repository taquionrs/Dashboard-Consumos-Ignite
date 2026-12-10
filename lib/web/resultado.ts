// Resultado final de un test: se calcula con los eventos al terminarlo y se guarda, para que el historial no dependa de los eventos crudos.
// Este módulo es puro (sin base de datos), así que se puede probar solo.
import { goalLabel, slotOf } from "./catalog";
import { experimentResults, verdict } from "./metrics";
import type { EventRow, Experiment, ResultadoFinal } from "./types";

const DIA = 86400000;

/** La decisión: "Terminar y quedarme con la B" guarda la B como ganadora; con la original no se guarda ganadora. */
export const decisionDe = (ganador: string | null | undefined): ResultadoFinal["decision"] => (ganador && ganador !== "A" ? "nueva" : "original");

export function armarResultado(exp: Experiment, events: EventRow[], ganador: string | null, ahora: Date = new Date()): ResultadoFinal {
  const res = experimentResults(exp, events);
  const v = verdict(exp, res);
  const inicio = new Date(exp.started_at ?? exp.created_at).getTime();
  const fin = exp.ended_at ? new Date(exp.ended_at).getTime() : ahora.getTime();
  return {
    version: 1,
    guardado_en: ahora.toISOString(),
    dias: Math.max(1, Math.round((fin - inicio) / DIA)),
    meta: goalLabel(exp.landing, exp.goal_event, exp.goal_target),
    lugar: slotOf(exp.landing, exp.slot)?.label ?? exp.slot,
    ganador,
    decision: decisionDe(ganador),
    veredicto: v.text,
    visitasRecomendadas: res.needed,
    totalVisitantes: res.rows.reduce((s, r) => s + r.visitors, 0),
    filas: res.rows.map((r) => ({
      name: r.name,
      value: r.value,
      visitantes: r.visitors,
      lograron: r.conversions,
      conversion: r.rate,
      diferencia: r.lift,
      probabilidad: r.prob,
      perdida: r.loss,
      esOriginal: r.isControl,
    })),
  };
}

export type ItemHistorial = { exp: Experiment; resultado: ResultadoFinal; guardado: boolean };

const celda = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // para que Excel no tome el texto como una fórmula
  return `"${s.replace(/"/g, '""')}"`;
};
const num = (x: number | null, dec = 1) => (x === null || x === undefined ? "" : String(Math.round(x * 10 ** dec) / 10 ** dec).replace(".", ","));
const porc = (x: number | null) => (x === null ? "" : num(x * 100, 1) + " %");

/** CSV del historial: una fila por versión de cada test. */
export function csvHistorial(items: ItemHistorial[], nombreLanding: (slug: string) => string): string {
  const head = ["Test", "Clave", "Landing", "Qué se probó", "Meta", "Inicio", "Fin", "Días", "Versión", "Texto de la versión", "Visitantes", "Lograron la meta", "Conversión", "Diferencia con la original", "Probabilidad de ser mejor", "Pérdida si te equivocás (puntos)", "Decisión", "Veredicto", "Resultado", "Guardado el"];
  const lineas = [head.map(celda).join(",")];
  for (const { exp, resultado: r, guardado } of items) {
    for (const f of r.filas) {
      lineas.push(
        [
          exp.name, exp.key, nombreLanding(exp.landing), r.lugar, r.meta,
          exp.started_at?.slice(0, 10) ?? "", exp.ended_at?.slice(0, 10) ?? "", r.dias,
          f.name, f.value.replace(/\n/g, " / "), f.visitantes, f.lograron, porc(f.conversion),
          f.esOriginal ? "" : f.diferencia === null ? "" : (f.diferencia >= 0 ? "+" : "") + num(f.diferencia * 100, 0) + " %",
          f.esOriginal ? "" : porc(f.probabilidad), f.esOriginal ? "" : f.perdida === null ? "" : num(f.perdida * 100, 2),
          r.decision === "nueva" ? "Se eligió la B" : "Se eligió la original", r.veredicto,
          guardado ? "Guardado al terminar" : "Recalculado con los eventos", guardado ? r.guardado_en.slice(0, 10) : "",
        ].map(celda).join(","),
      );
    }
  }
  return "﻿" + lineas.join("\r\n");
}
