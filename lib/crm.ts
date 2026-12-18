import { readStoreConfig, redisPipeline } from "./redis";
import { parseRespuestaCrm, type RecursoCrm, type RespuestaCrm } from "./crmCore";

/**
 * Lectura del CRM de Comunidades: la «Vista general» de Pulso es una COPIA DE LECTURA. Pulso no calcula el resumen, se lo pide ya
 * armado a la Edge Function «pulso-lectura» del CRM (repo crm-comunidades-v2), que es la fuente de verdad. Mismo patrón que lib/maestro.ts.
 *
 * Variables:
 *   CRM_PULSO_URL    dirección de la función, https://<proyecto>.supabase.co/functions/v1/pulso-lectura
 *   CRM_PULSO_TOKEN  token de solo lectura de esa función (en el CRM se llama PULSO_LECTURA_TOKEN). ES UNA CREDENCIAL: solo en el hosting.
 *
 * El token nunca aparece en un mensaje de error. Sin Supabase en Pulso: no se le da ninguna clave de la base.
 *
 * SOLO SERVER-SIDE.
 */

export const CRM_NOT_CONFIGURED = "Falta conectar Pulso con el CRM: cargá CRM_PULSO_URL y CRM_PULSO_TOKEN en las variables de entorno.";

/** El CRM sincroniza Meta cada 4 horas: no tiene sentido pedirle lo mismo más seguido que cada 10 minutos. */
export const CRM_CACHE_SEGUNDOS = 600;

export function readCrmConfig(): { url: string; token: string } | null {
  const url = (process.env.CRM_PULSO_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.CRM_PULSO_TOKEN || "").trim();
  // Solo https; http se acepta únicamente hacia esta misma computadora (pruebas locales).
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url);
  if (!token || !(url.startsWith("https://") || local)) return null;
  return { url, token };
}

export interface ResultadoCrm {
  data: RespuestaCrm | null;
  warning?: string;
}

/** Mensaje en lenguaje simple para cada falla de la conexión. Sin el token ni la dirección. */
export function avisoDeEstado(status: number): string {
  if (status === 401) return "El CRM rechazó el token (CRM_PULSO_TOKEN no es el correcto o se cambió en el CRM).";
  if (status === 404) return "El CRM no encontró ese cliente.";
  if (status === 400) return "El CRM no entendió el pedido (cliente o fechas inválidos).";
  if (status === 429) return "El CRM recibió demasiados pedidos seguidos: probá de nuevo en un minuto.";
  if (status === 503) return "El CRM no está disponible para Pulso: la conexión está apagada (falta cargar su token en el CRM) o la base no respondió.";
  if (status >= 500) return `El CRM tuvo un problema al responder (HTTP ${status}).`;
  return `El CRM respondió HTTP ${status}.`;
}

/** Pide un recurso al CRM. Nunca lanza: devuelve `warning` en lugar de excepción. */
export async function fetchCrm(recurso: RecursoCrm, params: Record<string, string | undefined>, fetchFn: typeof fetch = fetch): Promise<ResultadoCrm> {
  const cfg = readCrmConfig();
  if (!cfg) return { data: null, warning: CRM_NOT_CONFIGURED };
  const url = new URL(cfg.url);
  url.searchParams.set("recurso", recurso);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  let res: Response;
  try {
    res = await fetchFn(url.toString(), {
      method: "GET",
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
  } catch (err: any) {
    // El mensaje de red puede traer la dirección: se recorta y no se incluye el token (nunca está en el mensaje).
    return { data: null, warning: `No se pudo contactar al CRM: ${String(err?.message || err).replace(cfg.token, "***").slice(0, 150)}` };
  }
  if (!res.ok) return { data: null, warning: avisoDeEstado(res.status) };
  const data = parseRespuestaCrm(await res.json().catch(() => null));
  if (!data) return { data: null, warning: "La respuesta del CRM no tiene la forma esperada (timestamp_update, ultimo_dia_meta y datos)." };
  return { data };
}

// ---------------------------------------------------------------------------
// Caché corto en Redis (Upstash): compartido entre instancias. Si Redis no está o falla, se sigue sin caché.
// ---------------------------------------------------------------------------

const claveCache = (recurso: string, params: Record<string, string | undefined>) =>
  `pulso:crm:${recurso}:` + Object.keys(params).filter((k) => params[k]).sort().map((k) => `${k}=${params[k]}`).join("&");

export async function fetchCrmConCache(recurso: RecursoCrm, params: Record<string, string | undefined>): Promise<ResultadoCrm & { desdeCache: boolean }> {
  const store = readStoreConfig();
  const key = claveCache(recurso, params);
  if (store) {
    try {
      const [hit] = await redisPipeline(store, [["GET", key]], "caché del CRM");
      if (typeof hit === "string") {
        const data = parseRespuestaCrm(JSON.parse(hit));
        if (data) return { data, desdeCache: true };
      }
    } catch {
      /* sin caché: se pide directo */
    }
  }
  const r = await fetchCrm(recurso, params);
  if (store && r.data) {
    try {
      await redisPipeline(store, [["SET", key, JSON.stringify({ timestamp_update: r.data.actualizadoAl, ultimo_dia_meta: r.data.ultimoDiaMeta, datos: r.data.datos }), "EX", CRM_CACHE_SEGUNDOS]], "caché del CRM");
    } catch {
      /* no se pudo guardar: no es grave */
    }
  }
  return { ...r, desdeCache: false };
}

// ---------------------------------------------------------------------------
// «Ya vio la guía»: por persona (no por navegador), en la misma base Upstash donde Pulso guarda lo demás.
// ---------------------------------------------------------------------------

const claveGuia = (email: string) => `pulso:crm:guia:${email.trim().toLowerCase()}`;

export async function guiaVista(email: string): Promise<boolean | null> {
  const store = readStoreConfig();
  if (!store || !email) return null;
  try {
    const [v] = await redisPipeline(store, [["GET", claveGuia(email)]], "registro de la guía");
    return v === "1";
  } catch {
    return null;
  }
}

export async function marcarGuiaVista(email: string): Promise<boolean> {
  const store = readStoreConfig();
  if (!store || !email) return false;
  try {
    await redisPipeline(store, [["SET", claveGuia(email), "1"]], "registro de la guía");
    return true;
  } catch {
    return false;
  }
}
