// Lectura de eventos de las páginas (Supabase, esquema landings). SOLO LECTURA: Pulso nunca escribe acá.
// Usa la misma operación que Norte-KPI (landings_admin → "events"), con la clave de servicio en variables de entorno
// (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY: las carga una persona en Vercel, nunca por chat).
import type { EventRow } from "./types";

const PAGE = 1000;
const MAX_PAGES = 60; // tope de seguridad: 60.000 eventos por consulta

export const webConfigurado = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

async function rpcEventos(args: Record<string, unknown>): Promise<EventRow[]> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/landings_admin`, {
    method: "POST",
    cache: "no-store",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_op: "events", p_args: args }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function fetchEventos(opts: { landing?: string; from: Date; to?: Date; experiment?: string }): Promise<EventRow[]> {
  if (!webConfigurado()) throw new Error("Falta conectar Pulso a la base de las páginas (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY).");
  const all: EventRow[] = [];
  for (let p = 0; p < MAX_PAGES; p++) {
    const rows = await rpcEventos({
      desde: opts.from.toISOString(),
      hasta: opts.to?.toISOString() ?? null,
      landing: opts.landing ?? null,
      experiment: opts.experiment ?? null,
      offset: p * PAGE,
      limit: PAGE,
    });
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
}
