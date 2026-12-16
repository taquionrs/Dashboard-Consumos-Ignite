import { CLIENTES_COMUNIDADES, clientePorId } from "./clientesComunidades";
import { normAccountId } from "./matchKeys";
import type { Creatividad } from "./creatividades";

/**
 * Links para compartir con un cliente (sin que tenga usuario en Pulso). Código puro: lo usan el servidor y la pantalla.
 *
 * Cómo funciona:
 * - Cada link es un código largo al azar (32 bytes, 256 bits) en la dirección /compartido/<código>. No se puede adivinar.
 * - El link está atado a UN alcance fijo: un cliente de comunidades (sus campañas) o una cuenta publicitaria entera. Lo que el cliente
 *   puede pedir lo decide el servidor según el link; el navegador del cliente no puede cambiar de cliente ni de cuenta.
 * - El cliente solo ve la tabla de creatividades de Meta, en uno de tres períodos fijos. Nada más de Pulso.
 * - No vence. Se corta desactivándolo desde Cuentas (o se reemplaza por otro).
 */

export type TipoAlcance = "cliente" | "cuenta";

export interface Alcance {
  tipo: TipoAlcance;
  /** id del cliente de comunidades, o id de la cuenta publicitaria (solo dígitos). */
  id: string;
}

export interface LinkCompartido extends Alcance {
  token: string;
  /** Nombre que ve el cliente arriba de la tabla. */
  etiqueta: string;
  creadoEl: string;
  creadoPor: string;
}

export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export const MAX_LINKS_POR_ALCANCE = 5;

export const tokenValido = (t: unknown): t is string => typeof t === "string" && TOKEN_RE.test(t);

/** Código al azar de 32 bytes en base64 seguro para URL (43 caracteres). */
export function nuevoToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Períodos que puede elegir el cliente (los mismos presets de Pulso; nada de fechas libres). */
export const PERIODOS_COMPARTIDOS = [
  { key: "month", label: "Este mes" },
  { key: "lastmonth", label: "Mes pasado" },
  { key: "28d", label: "Últimos 28 días" },
] as const;
export type PeriodoCompartido = (typeof PERIODOS_COMPARTIDOS)[number]["key"];
export const periodoValido = (p: unknown): p is PeriodoCompartido => PERIODOS_COMPARTIDOS.some((x) => x.key === p);

/**
 * Una cuenta publicitaria entera solo se comparte si es de un solo cliente. «TQN - Growing 2 - LC» tiene las campañas de varios clientes
 * de comunidades: ahí se comparte por cliente (solo sus campañas), nunca por cuenta, para no mostrarle a uno lo de otro.
 */
export function cuentaCompartible(cuentaId: string): boolean {
  const id = normAccountId(cuentaId);
  if (!id) return false;
  return !CLIENTES_COMUNIDADES.some((c) => c.cuentaMeta === id && c.campanas.length > 0);
}

/** ¿El alcance existe y se puede compartir? Devuelve el motivo si no. */
export function validarAlcance(a: Alcance): { ok: true; alcance: Alcance } | { ok: false; error: string } {
  if (a.tipo === "cliente") {
    return clientePorId(a.id) ? { ok: true, alcance: { tipo: "cliente", id: a.id } } : { ok: false, error: "Ese cliente no existe." };
  }
  if (a.tipo === "cuenta") {
    const id = normAccountId(a.id);
    if (!id) return { ok: false, error: "Falta la cuenta publicitaria." };
    if (!cuentaCompartible(id)) return { ok: false, error: "Esa cuenta tiene campañas de varios clientes: compartí por cliente, para que cada uno vea solo lo suyo." };
    return { ok: true, alcance: { tipo: "cuenta", id } };
  }
  return { ok: false, error: "Tipo de link desconocido." };
}

/** Lo que sale hacia el navegador del cliente: sin identificadores ni nombres de cuenta, solo lo que la tabla muestra. */
export function paraElCliente(items: Creatividad[]): Creatividad[] {
  // Hook rate, hold rate y sus datos son análisis interno de los videos: no salen hacia el cliente.
  return items.map((c) => ({ ...c, accountId: "", accountName: "", campaignId: "", adsetId: "", plays3s: undefined, thruplays: undefined, hook: undefined, hold: undefined }));
}

/** Dirección del link para mandarle al cliente. */
export const direccionDelLink = (origen: string, token: string) => `${origen.replace(/\/+$/, "")}/compartido/${token}`;
