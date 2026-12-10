// Lectura de eventos de las páginas (Supabase, esquema landings). SOLO LECTURA: Pulso nunca escribe acá.
// Usa la misma operación que Norte-KPI (landings_admin → "events"), con la clave de servicio en variables de entorno
// (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY: las carga una persona en Vercel, nunca por chat).
import type { EventRow, NewUtmLink, UtmLink } from "./types";

const PAGE = 1000;
const MAX_PAGES = 60; // tope de seguridad: 60.000 eventos por consulta

export const webConfigurado = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Única puerta a la base: la función landings_admin (solo clave de servicio). Las mismas operaciones que usa Norte-KPI. */
async function rpc(op: string, args: Record<string, unknown> = {}) {
  if (!webConfigurado()) throw new Error("Falta conectar Pulso a la base de las páginas (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY).");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/landings_admin`, {
    method: "POST",
    cache: "no-store",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_op: op, p_args: args }),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    if (text.includes("utm_links_landing_source")) throw new Error("Ese link ya está en el registro.");
    throw new Error(`Supabase ${res.status}: ${text}`);
  }
  return res.json();
}

const rpcEventos = (args: Record<string, unknown>) => rpc("events", args) as Promise<EventRow[]>;

export async function fetchEventos(opts: { landing?: string; from: Date; to?: Date; experiment?: string }): Promise<EventRow[]> {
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

// ---------- Links con UTM (registro) ----------
// ESCRIBEN en la base, con las mismas operaciones de Norte-KPI (utm_*). Sin tablas nuevas.
export async function listUtm(): Promise<UtmLink[]> {
  return (await rpc("utm_list")) as UtmLink[];
}
export async function createUtm(input: NewUtmLink): Promise<void> {
  await rpc("utm_create", input as unknown as Record<string, unknown>);
}
/** Carga varios links a la vez y saltea los que ya existen. Devuelve cuántos creó. */
export async function createManyUtm(rows: NewUtmLink[]): Promise<number> {
  const res = (await rpc("utm_create_many", { rows })) as { creados: number };
  return res.creados;
}
export async function updateUtm(id: string, patch: Partial<Pick<UtmLink, "status" | "start_date" | "end_date" | "owner" | "notes">>): Promise<void> {
  await rpc("utm_update", { id, patch });
}
export async function deleteUtm(id: string): Promise<void> {
  await rpc("utm_delete", { id });
}
