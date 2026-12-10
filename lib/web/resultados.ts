// Cálculo del resultado final y del historial de tests con los datos de la base. La parte pura está en resultado.ts.
import { armarResultado, type ItemHistorial } from "./resultado";
import { fetchEvents, listExperiments } from "./store";
import type { Experiment, ResultadoFinal } from "./types";

/** Calcula el resultado de un test con sus eventos (desde que empezó hasta que terminó, o hasta ahora). */
export async function calcularResultado(exp: Experiment, ganador: string | null): Promise<ResultadoFinal> {
  const events = exp.started_at
    ? await fetchEvents({ from: new Date(exp.started_at), to: exp.ended_at ? new Date(exp.ended_at) : undefined, landing: exp.landing, experiment: exp.key })
    : [];
  return armarResultado(exp, events, ganador);
}

/** Los tests terminados, del más reciente al más viejo. Si alguno no tiene resultado guardado, se recalcula (y figura como tal). */
export async function itemsDeHistorial(landing?: string): Promise<ItemHistorial[]> {
  const terminados = (await listExperiments())
    .filter((e) => e.status === "ended" && (!landing || e.landing === landing))
    .sort((a, b) => (b.ended_at ?? b.created_at).localeCompare(a.ended_at ?? a.created_at));
  const out: ItemHistorial[] = [];
  for (const exp of terminados) {
    if (exp.resultado) { out.push({ exp, resultado: exp.resultado, guardado: true }); continue; }
    try { out.push({ exp, resultado: await calcularResultado(exp, exp.winner ?? null), guardado: false }); } catch { /* sin eventos: se omite */ }
  }
  return out;
}
