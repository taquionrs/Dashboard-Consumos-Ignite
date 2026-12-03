/**
 * Clientes de comunidades que se miran en la vista Cuentas, cada uno con su pauta (cuenta publicitaria de Meta y campañas)
 * y su orgánico (fan pages / cuentas de Instagram, TikTok y YouTube). Código puro: lo usan el servidor y la pantalla.
 *
 * - "TQN - Growing 2 - LC" tiene las campañas y las fan pages de La Comunidad Podcast, El Enjambre y Cortado en Jarrito:
 *   las campañas se separan por el nombre (ej. TQN_AON_META_INTERACCION_MANUAL_ENJAMBRE).
 * - "La Escapada - Taquion" es solo de La Escapada: toda la cuenta es del cliente.
 */

export interface ClienteComunidad {
  id: string;
  nombre: string;
  /** Cuenta publicitaria de Meta (solo dígitos). */
  cuentaMeta: string;
  /** Fragmentos del nombre de campaña que la hacen de este cliente (en minúsculas, sin tildes). Vacío = toda la cuenta. */
  campanas: string[];
  /** Fragmentos del nombre de su cuenta orgánica (página, usuario o canal), sin espacios ni signos. */
  organico: string[];
}

export const CLIENTES_COMUNIDADES: ClienteComunidad[] = [
  { id: "comunidad-podcast", nombre: "La Comunidad Podcast", cuentaMeta: "1669338306456901", campanas: ["la_comunidad", "comunidad podcast", "comunidad_podcast"], organico: ["lacomunidadpodcast", "comunidadpodcast"] },
  { id: "enjambre", nombre: "El Enjambre", cuentaMeta: "1669338306456901", campanas: ["enjambre"], organico: ["enjambre"] },
  { id: "la-escapada", nombre: "La Escapada", cuentaMeta: "728417251039075", campanas: [], organico: ["laescapada"] },
  { id: "cortado-en-jarrito", nombre: "Cortado en Jarrito", cuentaMeta: "1669338306456901", campanas: ["cortado_en_jarrito", "cortado en jarrito"], organico: ["cortadoenjarrito"] },
];

export const clientePorId = (id: string | null | undefined) => CLIENTES_COMUNIDADES.find((c) => c.id === id) ?? null;

/** Minúsculas y sin tildes. */
export const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Solo letras y números: «Cortado en Jarrito», «cortado_en_jarrito» y «@cortadoenjarrito» quedan iguales. */
export const compacto = (t: string) => sinTildes(t).replace(/[^a-z0-9]/g, "");

const soloDigitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** ¿Esta campaña es del cliente? Misma cuenta publicitaria y, si el cliente comparte cuenta, el nombre tiene su palabra. */
export function campanaEsDeCliente(c: { accountId: string; campaignName: string }, cli: ClienteComunidad): boolean {
  if (soloDigitos(c.accountId) !== cli.cuentaMeta) return false;
  if (cli.campanas.length === 0) return true;
  const nombre = sinTildes(c.campaignName);
  return cli.campanas.some((k) => nombre.includes(k));
}

/** ¿Esta cuenta orgánica (nombre de página, usuario o canal) es del cliente? */
export function organicaEsDeCliente(nombreCuenta: string, cli: ClienteComunidad): boolean {
  const n = compacto(nombreCuenta);
  return cli.organico.some((k) => n.includes(k));
}
