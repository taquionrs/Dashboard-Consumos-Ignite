import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cronAuth";
import { hasWindsorCredentials, resolveDateRange } from "@/lib/windsor";
import { PAGES_HEADER } from "@/lib/access";
import { getPresupuesto } from "@/lib/cuentas";
import { runDailyMetaReview } from "@/lib/metaAuditRun";
import { fetchMediaPlanTargets } from "@/lib/mediaPlan";
import { guardarProyectados } from "@/lib/proyectadoHistorial";
import { GET as getSpend } from "@/app/api/spend/route";
import { GET as getCampaigns } from "@/app/api/campaigns/route";
import { GET as getAds } from "@/app/api/ads/route";
import { GET as getComparison } from "@/app/api/platform-comparison/route";
import { GET as getOrganico } from "@/app/api/cuentas/organico/route";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Calentamiento diario de Windsor: pide, temprano a la mañana y antes de que entre el equipo, lo mismo que
 * piden las pantallas con el período por defecto ("Este mes"). Windsor tarda más de 20 s en la PRIMERA
 * consulta de una ventana nueva (la ventana de "Este mes" cambia de fecha final cada día) y responde en
 * segundos las siguientes; así, cuando alguien abre Pulso, las consultas ya están calientes.
 *
 * Llama directo a los handlers de las rutas (sin pasar por el login ni por la red), así que de paso
 * también deja llena la caché en memoria de esta instancia.
 *
 * Seguridad: igual que /api/cron/notify, es una ruta que el SSO deja pasar (ver CRON_PATHS en lib/access.ts)
 * y por eso exige `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET queda cerrada.
 *
 * ORGÁNICO (Cuentas): también se calienta, con los períodos con los que abre esa pantalla ("Este mes", "Últimos 28 días" y "Todo el plan").
 * Las publicaciones de Instagram son la consulta más pesada de Windsor y, en frío, pasaban los 50 s. Se piden de a un período, después de
 * lo demás y dentro de un presupuesto de tiempo, para no apretar a Windsor ni pasarse de maxDuration.
 *
 * La REVISIÓN DE CAMPAÑAS DE META (lib/metaAuditRun.ts) NO corre sola todos los días: sus alertas llegan al canal solo
 * los martes y jueves, dentro del resumen (app/api/cron/notify), que es lo que el equipo planificó. Acá se puede
 * correr a mano (?soloMeta=1) o volver a activar la revisión diaria con META_DAILY_REVIEW=1 (avisa solo lo nuevo).
 *
 * GET /api/cron/calentar              → calienta Windsor (y nada más; no manda mensajes).
 * GET /api/cron/calentar?soloMeta=1   → solo la revisión de Meta (sin calentar Windsor); avisa a Chat lo nuevo.
 * GET /api/cron/calentar?soloMeta=1&dryRun=1 → igual, pero no envía ni guarda nada: devuelve el mensaje.
 * GET /api/cron/calentar?meta=1       → calienta Windsor y además revisa Meta.
 *
 * HISTORIAL DEL PROYECTADO (lib/proyectadoHistorial.ts): además de calentar, guarda una foto del presupuesto proyectado de cada mes que
 * tenga filas en la hoja. El mes en curso se actualiza todos los días; cuando el mes termina queda congelado, y Pulso lo usa para
 * "Mes anterior" aunque después se edite o borre la hoja. Se informa en `proyectado` de la respuesta.
 *
 * Plan Hobby de Vercel: un cron corre como máximo una vez por día, y dentro de la hora indicada.
 */

const BASE = "http://calentamiento.local";

async function guardarProyectado() {
  try {
    const { targets, warning } = await fetchMediaPlanTargets();
    if (warning) return { ok: false, error: warning.slice(0, 200) };
    const r = await guardarProyectados(targets);
    return { ok: true, ...r };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err).slice(0, 200) };
  }
}

const CALLS: { name: string; run: () => Promise<Response> }[] = [
  { name: "finanzas", run: () => getSpend(new Request(`${BASE}/api/spend?range=month`)) },
  ...(["google", "meta", "tiktok"] as const).flatMap((p) => [
    { name: `campañas ${p}`, run: () => getCampaigns(new Request(`${BASE}/api/campaigns?platform=${p}&range=month`)) },
    { name: `anuncios ${p}`, run: () => getAds(new Request(`${BASE}/api/ads?platform=${p}&range=month`)) },
  ]),
  { name: "comparación", run: () => getComparison(new Request(`${BASE}/api/platform-comparison?range=month`)) },
];

/** Tiempo máximo (desde el inicio) para empezar a calentar un período del orgánico: cada uno puede tardar hasta ~90 s. */
const ORGANICO_INICIO_MAX_MS = 190_000;

/** Períodos con los que Cuentas pide el orgánico (siempre como rango propio, igual que la pantalla, para que coincida la caché). */
async function ventanasOrganico(): Promise<{ name: string; desde: string; hasta: string }[]> {
  const ventana = (name: string, key: "month" | "28d") => {
    const r = resolveDateRange(key);
    return { name: `orgánico ${name}`, desde: r.dateFrom, hasta: r.dateTo };
  };
  const out = [ventana("este mes", "month"), ventana("últimos 28 días", "28d")];
  try {
    const inicio = (await getPresupuesto())?.inicio ?? `${new Date().getFullYear()}-01-01`;
    out.push({ name: "orgánico todo el plan", desde: inicio, hasta: "9999-12-31" });
  } catch {
    // Sin presupuesto cargado no hay "todo el plan": se calientan los otros dos.
  }
  return out;
}

async function calentarOrganico(t0: number) {
  const out: { name: string; status: number; ok: boolean; seconds: number; warnings?: string[]; error?: string; skipped?: true }[] = [];
  for (const v of await ventanasOrganico()) {
    if (Date.now() - t0 > ORGANICO_INICIO_MAX_MS) {
      out.push({ name: v.name, status: 0, ok: true, seconds: 0, skipped: true });
      continue;
    }
    const start = Date.now();
    try {
      // Ruta interna: pasa sin login porque el cron ya se autenticó con CRON_SECRET; el encabezado solo le dice a la ruta que es "Finanzas".
      const res = await getOrganico(
        new Request(`${BASE}/api/cuentas/organico?${new URLSearchParams({ range: "custom", from: v.desde, to: v.hasta })}`, { headers: { [PAGES_HEADER]: "finanzas" } })
      );
      const body: any = await res.clone().json().catch(() => ({}));
      const warnings: string[] = Array.isArray(body?.warnings) ? body.warnings.map((w: string) => String(w).slice(0, 160)).slice(0, 3) : [];
      out.push({ name: v.name, status: res.status, ok: res.ok, seconds: Math.round((Date.now() - start) / 100) / 10, ...(warnings.length ? { warnings } : {}) });
    } catch (err: any) {
      out.push({ name: v.name, status: 500, ok: false, seconds: Math.round((Date.now() - start) / 100) / 10, error: String(err?.message || err).slice(0, 200) });
    }
  }
  return out;
}

export async function GET(request: Request) {
  const auth = cronAuthorized(request);
  if (auth === "unconfigured") {
    return NextResponse.json({ error: "CRON_SECRET no está configurada en este entorno: la ruta queda cerrada." }, { status: 503 });
  }
  if (!auth) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const dryRun = params.get("dryRun") === "1";
  const onlyMeta = params.get("soloMeta") === "1";
  const warm = !onlyMeta && hasWindsorCredentials();

  const t0 = Date.now();
  // La revisión de Meta y el calentamiento de Windsor son independientes: van en paralelo.
  const runMeta = onlyMeta || params.get("meta") === "1" || process.env.META_DAILY_REVIEW === "1";
  const skipped = { configured: true, ok: true, found: 0, newCount: 0, sent: 0, pixelCheck: false, skipped: true as const };
  const metaPromise = (runMeta ? runDailyMetaReview({ dryRun }) : Promise.resolve(skipped)).catch((err: any) => ({ configured: true, ok: false, found: 0, newCount: 0, sent: 0, pixelCheck: false, error: String(err?.message || err) }));
  const proyectadoPromise = warm ? guardarProyectado() : Promise.resolve(null);
  const results = await Promise.all(
    (warm ? CALLS : []).map(async ({ name, run }) => {
      const start = Date.now();
      try {
        const res = await run();
        // Avisos de la respuesta (si Windsor devolvió algo incompleto, la pantalla no lo guarda en la caché).
        const body: any = await res.clone().json().catch(() => ({}));
        const warnings: string[] = Array.isArray(body?.warnings) ? body.warnings.map((w: string) => String(w).slice(0, 160)).slice(0, 3) : [];
        return { name, status: res.status, ok: res.ok, seconds: Math.round((Date.now() - start) / 100) / 10, ...(warnings.length ? { warnings } : {}) };
      } catch (err: any) {
        return { name, status: 500, ok: false, seconds: Math.round((Date.now() - start) / 100) / 10, error: String(err?.message || err).slice(0, 200) };
      }
    })
  );

  // El orgánico va después de lo demás (compite por las mismas consultas a Windsor) y de a un período.
  const organico = warm ? await calentarOrganico(t0) : [];

  const meta = await metaPromise;
  const proyectado = await proyectadoPromise;
  const failed = [...results, ...organico].filter((r) => !r.ok);
  return NextResponse.json({
    ok: failed.length === 0 && meta.ok && (proyectado?.ok ?? true),
    totalSeconds: Math.round((Date.now() - t0) / 100) / 10,
    failed: failed.map((r) => r.name),
    results,
    organico,
    metaReview: meta,
    proyectado,
  });
}
