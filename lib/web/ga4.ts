// Lectura de GA4 (Google Analytics Data API). SOLO LECTURA. Sin credenciales cargadas, Pulso muestra «sin conexión» y nada más se rompe.
//
// Variables (las carga una persona en Vercel, como Sensitive; nunca por chat):
//   GA4_PROPIEDADES            «slug=número,slug=número»: la propiedad de cada landing (cada cliente tiene la suya)
//   GA4_PROPERTY_ID            propiedad que se usa para las landings que no figuren arriba
//   GA4_SERVICE_ACCOUNT_EMAIL  correo de la cuenta de servicio con rol «Lector» en cada propiedad
//   GA4_SERVICE_ACCOUNT_KEY    clave privada de esa cuenta (el texto «-----BEGIN PRIVATE KEY-----…»; los \n escritos como \\n se aceptan)
// Dos landings de un mismo cliente pueden compartir propiedad: se distinguen por el dominio (dimensión hostName).
import { createSign } from "node:crypto";

/** Número de propiedad de una landing: el suyo en GA4_PROPIEDADES o, si no figura, GA4_PROPERTY_ID. */
export function propiedadGa4(slug = ""): string | null {
  const par = (process.env.GA4_PROPIEDADES ?? "").split(",").map((p) => p.trim().split("="));
  const id = par.find(([s]) => s?.trim() === slug)?.[1]?.trim();
  if (id && /^\d+$/.test(id)) return id;
  return process.env.GA4_PROPERTY_ID || null;
}

export const ga4Configurado = (slug?: string) => Boolean(propiedadGa4(slug) && process.env.GA4_SERVICE_ACCOUNT_EMAIL && process.env.GA4_SERVICE_ACCOUNT_KEY);

const b64u = (x: string | Buffer) => Buffer.from(x).toString("base64url");

let token: { valor: string; vence: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.vence > Date.now() + 60_000) return token.valor;
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = b64u(JSON.stringify({ iss: process.env.GA4_SERVICE_ACCOUNT_EMAIL, scope: "https://www.googleapis.com/auth/analytics.readonly", aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 }));
  const firmado = `${b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${cuerpo}`;
  const clave = (process.env.GA4_SERVICE_ACCOUNT_KEY ?? "").replace(/\\n/g, "\n");
  const firma = createSign("RSA-SHA256").update(firmado).sign(clave);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${firmado}.${b64u(firma)}` }),
  });
  if (!res.ok) throw new Error(`Google no aceptó las credenciales de GA4 (${res.status}).`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { valor: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return token.valor;
}

export type ResumenGa4 = {
  usuarios: number;
  sesiones: number;
  usuariosNuevos: number;
  /** Segundos promedio con la página abierta por usuario activo. */
  tiempoMedio: number;
  eventos: Record<string, number>;
  canales: { canal: string; sesiones: number }[];
  ultimoDato: string | null;
};

export type EstadoGa4 = { estado: "sin_configurar" } | { estado: "error"; mensaje: string } | { estado: "ok"; datos: ResumenGa4 };

const cache = new Map<string, { vence: number; valor: EstadoGa4 }>();
const num = (x: string | undefined) => Number(x ?? 0) || 0;

/** Resumen de GA4 de una landing (por su dominio, en la propiedad de su cliente) en los últimos `dias` días. Cache de 10 minutos. */
export async function ga4Resumen(host: string, dias: number, incluirRobots: boolean, slug?: string): Promise<EstadoGa4> {
  if (!ga4Configurado(slug)) return { estado: "sin_configurar" };
  const propiedad = propiedadGa4(slug)!;
  const clave = `${propiedad}|${host}|${dias}|${incluirRobots}`;
  const guardado = cache.get(clave);
  if (guardado && guardado.vence > Date.now()) return guardado.valor;
  let valor: EstadoGa4;
  try {
    const filtros: unknown[] = [{ filter: { fieldName: "hostName", stringFilter: { matchType: "EXACT", value: host } } }];
    // Mismo criterio que la sección Web: sin EE. UU., salvo que se pidan los robots.
    if (!incluirRobots) filtros.push({ notExpression: { filter: { fieldName: "country", stringFilter: { matchType: "EXACT", value: "United States" } } } });
    const base = { dateRanges: [{ startDate: `${dias - 1}daysAgo`, endDate: "today" }], dimensionFilter: { andGroup: { expressions: filtros } } };
    const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propiedad)}:batchRunReports`, {
      method: "POST",
      cache: "no-store",
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          { ...base, metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "newUsers" }, { name: "userEngagementDuration" }] },
          { ...base, dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], limit: 100 },
          { ...base, dimensions: [{ name: "sessionDefaultChannelGroup" }], metrics: [{ name: "sessions" }], limit: 20, orderBys: [{ metric: { metricName: "sessions" }, desc: true }] },
          { ...base, dimensions: [{ name: "date" }], metrics: [{ name: "eventCount" }], limit: 1, orderBys: [{ dimension: { dimensionName: "date" }, desc: true }] },
        ],
      }),
    });
    if (!res.ok) throw new Error(`GA4 respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const [tot, ev, can, ult] = (await res.json()).reports as { rows?: { dimensionValues?: { value: string }[]; metricValues: { value: string }[] }[] }[];
    const t = tot.rows?.[0]?.metricValues ?? [];
    const usuarios = num(t[0]?.value);
    const fecha = ult.rows?.[0]?.dimensionValues?.[0]?.value;
    valor = {
      estado: "ok",
      datos: {
        usuarios,
        sesiones: num(t[1]?.value),
        usuariosNuevos: num(t[2]?.value),
        tiempoMedio: usuarios > 0 ? num(t[3]?.value) / usuarios : 0,
        eventos: Object.fromEntries((ev.rows ?? []).map((r) => [r.dimensionValues![0].value, num(r.metricValues[0].value)])),
        canales: (can.rows ?? []).map((r) => ({ canal: r.dimensionValues![0].value, sesiones: num(r.metricValues[0].value) })),
        ultimoDato: fecha && /^\d{8}$/.test(fecha) ? `${fecha.slice(6, 8)}/${fecha.slice(4, 6)}/${fecha.slice(0, 4)}` : null,
      },
    };
  } catch (e) {
    valor = { estado: "error", mensaje: e instanceof Error ? e.message : "No se pudo leer GA4." };
  }
  // Un error no se guarda: al recargar se vuelve a intentar.
  if (valor.estado === "ok") cache.set(clave, { vence: Date.now() + 10 * 60_000, valor });
  return valor;
}

/** Enlaces a Clarity por landing. Variable CLARITY_PROYECTOS: «slug=idDelProyecto,slug=idDelProyecto» (el ID es público, el mismo del script de la landing). */
export function clarityUrl(slug: string): string | null {
  const par = (process.env.CLARITY_PROYECTOS ?? "").split(",").map((p) => p.trim().split("="));
  const id = par.find(([s]) => s === slug)?.[1]?.trim();
  return id && /^[a-z0-9]{6,16}$/i.test(id) ? `https://clarity.microsoft.com/projects/view/${id}/dashboard` : null;
}
