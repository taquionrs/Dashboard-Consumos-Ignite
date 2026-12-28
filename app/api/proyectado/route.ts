import { NextResponse } from "next/server";
import { fetchProyectadoClientes, targetsFor } from "@/lib/mediaPlan";
import { fetchGoogleAdsCampaigns } from "@/lib/windsorCampaigns";
import { fetchMetaCampaigns } from "@/lib/windsorMeta";
import { fetchTiktokCampaigns } from "@/lib/windsorTiktok";
import { hasWindsorCredentials, rangeFromDates, resolveDateRange } from "@/lib/windsor";
import { cachedWithFallback, hasDegradedWarning, staleWarning, CACHE_FRESH_MS, CACHE_MAX_STALE_MS } from "@/lib/cache";
import { armarProyectado, deHojaAnual, mesesElegibles, PRIMER_MES_HOJA_ANUAL, type ProyectadoRespuesta } from "@/lib/proyectadoCore";

export const dynamic = "force-dynamic";
export const maxDuration = 90; // ver WINDSOR_TIMEOUT_MS en lib/windsorFetch.ts

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/proyectado?mes=AAAA-MM → proyectado (hoja maestra) y gastado (Windsor) del mes, por cliente. */
export async function GET(request: Request) {
  const now = new Date();
  const hoy = resolveDateRange("today", now).dateTo;
  const mes = new URL(request.url).searchParams.get("mes") || hoy.slice(0, 7);
  if (!mesesElegibles(hoy).includes(mes)) return NextResponse.json({ error: "Ese mes no se puede consultar." }, { status: 400, headers: NO_STORE });
  if (!hasWindsorCredentials()) {
    return NextResponse.json({ error: "Sin conexión a Windsor.ai no hay proyectado ni gasto para mostrar." }, { status: 503, headers: NO_STORE });
  }

  const [y, m] = mes.split("-").map(Number);
  const desde = `${mes}-01`;
  const fin = `${mes}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  const hasta = desde > hoy ? null : fin > hoy ? hoy : fin;

  try {
    const result = await cachedWithFallback<ProyectadoRespuesta>({
      key: `proyectado:${mes}:${hasta}`,
      freshMs: CACHE_FRESH_MS,
      maxStaleMs: CACHE_MAX_STALE_MS,
      load: async () => {
        const rango = hasta ? rangeFromDates(desde, hasta) : null;
        const sin = { campaigns: [], warnings: [] as string[], failed: false };
        const anual = mes >= PRIMER_MES_HOJA_ANUAL;
        const [hoja, google, meta, tiktok] = await Promise.all([
          anual ? fetchProyectadoClientes(now) : targetsFor([mes], now),
          rango ? fetchGoogleAdsCampaigns(rango) : sin,
          rango ? fetchMetaCampaigns(rango) : sin,
          rango ? fetchTiktokCampaigns(rango) : sin,
        ]);
        // Sin la hoja o sin alguna plataforma los totales saldrían más bajos sin que se note: mejor error o el último dato bueno.
        if (hoja.warning) throw new Error(hoja.warning);
        const caidas = [google, meta, tiktok].filter((r) => r.failed);
        if (caidas.length) throw new Error(caidas.flatMap((r) => r.warnings).join(" | ") || "Windsor.ai no respondió");
        const gastos = [
          ...google.campaigns.map((c) => ({ ...c, plataforma: "google" })),
          ...meta.campaigns.map((c) => ({ ...c, plataforma: "meta" })),
          ...tiktok.campaigns.map((c) => ({ ...c, plataforma: "tiktok" })),
        ];
        const deAnual = "rows" in hoja ? deHojaAnual(hoja.rows, mes) : null;
        const filas = "targets" in hoja ? hoja.targets.filter((t) => t.mes === mes || t.mes === desde) : deAnual!.filas;
        const warnings = [...google.warnings, ...meta.warnings, ...tiktok.warnings];
        return { mes, hasta, ...armarProyectado(filas, gastos), filasHoja: deAnual?.nombres.length ? deAnual.nombres : undefined, warnings: warnings.length ? warnings : undefined };
      },
      isClean: (r) => r.clientes.length > 0 && !hasDegradedWarning(r.warnings),
      describe: (r) => (r.warnings ?? []).join(" | "),
    });
    const body = result.stale ? { ...result.value, warnings: [staleWarning(result.ageMs, result.refreshError)] } : result.value;
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ error: `No se pudo armar el proyectado. ${err?.message || err}` }, { status: 502, headers: NO_STORE });
  }
}
