import { normalizeEmail } from "./auth";
import { readStoreConfig, redisPipeline, type Cmd, type StoreConfig } from "./redis";
import { MAX_LINKS_POR_ALCANCE, nuevoToken, tokenValido, type Alcance, type LinkCompartido } from "./compartirCore";

/**
 * Almacenamiento de los links para compartir con clientes (reglas en lib/compartirCore.ts).
 *
 * Upstash Redis (lib/redis.ts), la misma base de usuarios, alertas y presupuesto:
 *   pulso:compartir:link:<código>   JSON de LinkCompartido (existe = el link está activo)
 *   pulso:compartir:todos           conjunto con todos los códigos activos (para listar)
 *
 * Desactivar un link borra su clave: desde ese momento deja de abrir. El código se guarda completo (no un resumen) para poder
 * volver a mostrar el link en Cuentas y copiarlo de nuevo sin tener que generar otro.
 *
 * SOLO SERVER-SIDE.
 */

const K = { link: (t: string) => `pulso:compartir:link:${t}`, todos: "pulso:compartir:todos" };
const STORE = "registro de links compartidos";

export class CompartirError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const COMPARTIR_NOT_CONFIGURED = "Los links para clientes no se pueden usar: falta conectar Upstash Redis (KV_REST_API_URL y KV_REST_API_TOKEN).";

function store(): StoreConfig {
  const cfg = readStoreConfig();
  if (!cfg) throw new CompartirError(503, COMPARTIR_NOT_CONFIGURED);
  return cfg;
}
const pipeline = (cmds: Cmd[]) => redisPipeline(store(), cmds, STORE);

function parse(raw: unknown): LinkCompartido | null {
  if (typeof raw !== "string") return null;
  try {
    const l = JSON.parse(raw);
    return l && tokenValido(l.token) && (l.tipo === "cliente" || l.tipo === "cuenta") && typeof l.id === "string" && typeof l.etiqueta === "string" ? (l as LinkCompartido) : null;
  } catch {
    return null;
  }
}

/** El link activo de un código (o null si no existe, está desactivado o el código no tiene la forma correcta). */
export async function buscarLink(token: string): Promise<LinkCompartido | null> {
  if (!tokenValido(token) || !readStoreConfig()) return null;
  const [raw] = await pipeline([["GET", K.link(token)]]);
  const l = parse(raw);
  return l && l.token === token ? l : null;
}

/** Links activos de un alcance, del más nuevo al más viejo. */
export async function linksDe(alcance: Alcance): Promise<LinkCompartido[]> {
  if (!readStoreConfig()) return [];
  const [tokens] = await pipeline([["SMEMBERS", K.todos]]);
  const lista = (Array.isArray(tokens) ? tokens : []).filter(tokenValido);
  if (lista.length === 0) return [];
  const raws = await pipeline(lista.map((t) => ["GET", K.link(t)] as Cmd));
  return raws
    .map(parse)
    .filter((l): l is LinkCompartido => !!l && l.tipo === alcance.tipo && l.id === alcance.id)
    .sort((a, b) => b.creadoEl.localeCompare(a.creadoEl));
}

/** Todos los links activos (de todos los clientes y cuentas), del más nuevo al más viejo. Es el registro que se ve en Cuentas. */
export async function todosLosLinks(): Promise<LinkCompartido[]> {
  if (!readStoreConfig()) return [];
  const [tokens] = await pipeline([["SMEMBERS", K.todos]]);
  const lista = (Array.isArray(tokens) ? tokens : []).filter(tokenValido);
  if (lista.length === 0) return [];
  const raws = await pipeline(lista.map((t) => ["GET", K.link(t)] as Cmd));
  return raws.map(parse).filter((l): l is LinkCompartido => !!l).sort((a, b) => b.creadoEl.localeCompare(a.creadoEl));
}

export async function crearLink(alcance: Alcance, etiqueta: string, actor: string): Promise<LinkCompartido> {
  const activos = await linksDe(alcance);
  if (activos.length >= MAX_LINKS_POR_ALCANCE) {
    throw new CompartirError(409, `Ya hay ${MAX_LINKS_POR_ALCANCE} links activos para esto. Desactivá alguno antes de crear otro.`);
  }
  const link: LinkCompartido = {
    ...alcance,
    token: nuevoToken(),
    etiqueta: etiqueta.replace(/\s+/g, " ").trim().slice(0, 80),
    creadoEl: new Date().toISOString(),
    creadoPor: normalizeEmail(actor),
  };
  await pipeline([
    ["SET", K.link(link.token), JSON.stringify(link)],
    ["SADD", K.todos, link.token],
  ]);
  return link;
}

/** Desactiva un link. Devuelve false si no existía. */
export async function desactivarLink(token: string): Promise<boolean> {
  if (!tokenValido(token)) return false;
  const [borrados] = await pipeline([
    ["DEL", K.link(token)],
    ["SREM", K.todos, token],
  ]);
  return Number(borrados) > 0;
}
