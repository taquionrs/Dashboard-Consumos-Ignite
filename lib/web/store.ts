// Lectura de eventos de las páginas (Supabase, esquema landings). SOLO LECTURA: Pulso nunca escribe acá.
// Usa la misma operación que Norte-KPI (landings_admin → "events"), con la clave de servicio en variables de entorno
// (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY: las carga una persona en Vercel, nunca por chat).
import type { EventRow, Experiment, NewExperiment, NewUtmLink, Status, UtmLink } from "./types";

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
    if (text.includes("landings_un_test_en_curso")) throw new Error("En esa landing ya hay un test en curso. Pausalo o terminalo antes.");
    if (text.includes("experiments_key_key")) throw new Error("Ya hay un test con ese identificador.");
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

// ---------- Tests A/B ----------
// ESCRIBEN en la base, con las mismas operaciones de Norte-KPI (experiment_*). Sin tablas nuevas.
export async function listExperiments(): Promise<Experiment[]> {
  return (await rpc("experiments")) as Experiment[];
}

export async function getExperiment(id: string): Promise<Experiment | null> {
  return (await listExperiments()).find((e) => e.id === id) ?? null;
}

export async function createExperiment(input: NewExperiment): Promise<Experiment> {
  return (await rpc("experiment_create", input as unknown as Record<string, unknown>)) as Experiment;
}

export async function updateExperiment(id: string, patch: Partial<Experiment>): Promise<void> {
  await rpc("experiment_update", { id, patch });
}

export async function deleteDraft(id: string): Promise<void> {
  await rpc("experiment_delete_draft", { id });
}

/** Cambia el estado de un test. Solo puede haber un test en curso por landing. */
export async function setStatus(id: string, status: Status, winner?: string | null, extra: Partial<Experiment> = {}): Promise<void> {
  const all = await listExperiments();
  const e = all.find((x) => x.id === id);
  if (!e) throw new Error("No encontré ese test.");
  if (status === "running") {
    const other = all.find((x) => x.landing === e.landing && x.status === "running" && x.id !== id);
    if (other) throw new Error(`En esa landing ya está en curso "${other.name}". Pausalo o terminalo antes.`);
  }
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const patch: Partial<Experiment> = { status };
  if (status === "running" && !e.started_at) {
    patch.started_at = now;
    // La cuenta regresiva arranca al iniciar: la duración elegida (en días) o la fecha de fin que se eligió al crear.
    if (e.duration_days) patch.ends_at = new Date(nowMs + e.duration_days * 86400000).toISOString();
    else if (e.ends_at && new Date(e.ends_at).getTime() <= nowMs) throw new Error("La fecha de fin que elegiste ya pasó. Creá el test de nuevo con otra duración.");
  }
  if (status === "running" && e.started_at && e.paused_at && e.ends_at) {
    // Al reanudar, el tiempo que estuvo pausado no se descuenta: la fecha de fin se corre.
    patch.ends_at = new Date(new Date(e.ends_at).getTime() + (nowMs - new Date(e.paused_at).getTime())).toISOString();
    patch.paused_at = null;
  }
  if (status === "paused") patch.paused_at = now;
  if (status === "ended") {
    patch.ended_at = now;
    patch.winner = winner ?? null;
    patch.paused_at = null;
  }
  await updateExperiment(id, { ...patch, ...extra });
}


/** Mismo nombre que en Norte-KPI, para el código migrado tal cual. */
export const fetchEvents = fetchEventos;
