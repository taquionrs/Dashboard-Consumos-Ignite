/**
 * Vista general del CRM de Comunidades dentro de Pulso: copia de LECTURA. Pulso no calcula el resumen: se lo pide ya armado al CRM
 * (ver lib/crm.ts) y acá solo se leen las respuestas y se hacen dos divisiones (Hook y Hold).
 * Código puro, sin red ni navegador: lo usan el servidor, la pantalla y las pruebas.
 */

export const RECURSOS_CRM = ["semaforo", "video", "embudo", "eventos"] as const;
export type RecursoCrm = (typeof RECURSOS_CRM)[number];

export type PeriodoCrm = "hoy" | "7d" | "30d" | "propio";
export const PERIODOS_CRM: { key: PeriodoCrm; label: string }[] = [
  { key: "hoy", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "30d", label: "30 días" },
  { key: "propio", label: "Fechas propias" },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DIAS = 366;

export const esFechaIso = (v: unknown): v is string => typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;

const sumarDias = (iso: string, dias: number) => new Date(Date.parse(iso + "T00:00:00Z") + dias * 86400000).toISOString().slice(0, 10);

/** Hoy en Argentina (UTC−3, sin horario de verano), en YYYY-MM-DD. */
export function hoyArgentina(ahora: Date = new Date()): string {
  return new Date(ahora.getTime() - 3 * 3600000).toISOString().slice(0, 10);
}

/** Rango [desde, hasta] de un período. `propio` usa las fechas que eligió la persona. */
export function rangoDePeriodo(periodo: PeriodoCrm, hoy: string, propio?: { desde: string; hasta: string }): { desde: string; hasta: string } {
  if (periodo === "hoy") return { desde: hoy, hasta: hoy };
  if (periodo === "7d") return { desde: sumarDias(hoy, -6), hasta: hoy };
  if (periodo === "30d") return { desde: sumarDias(hoy, -29), hasta: hoy };
  return { desde: propio?.desde ?? hoy, hasta: propio?.hasta ?? hoy };
}

/** Valida un rango pedido por la pantalla. Devuelve el motivo si no sirve. */
export function validarRango(desde: unknown, hasta: unknown): { ok: true; desde: string; hasta: string } | { ok: false; error: string } {
  if (!esFechaIso(desde) || !esFechaIso(hasta)) return { ok: false, error: "Las fechas tienen que venir como AAAA-MM-DD." };
  if (desde > hasta) return { ok: false, error: "La fecha «desde» no puede ser posterior a «hasta»." };
  const dias = (Date.parse(hasta + "T00:00:00Z") - Date.parse(desde + "T00:00:00Z")) / 86400000 + 1;
  if (dias > MAX_DIAS) return { ok: false, error: `El período no puede pasar de ${MAX_DIAS} días.` };
  return { ok: true, desde, hasta };
}

/** Slug de cliente del CRM: minúsculas, números y guiones. */
export const esSlugCliente = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,62}$/.test(v);

const esUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export { esUuid };

// ---------------------------------------------------------------------------
// Lo que devuelve el CRM
// ---------------------------------------------------------------------------

/** Número o null: un dato que no llegó NUNCA se vuelve 0. */
export function numeroONull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
const texto = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

export interface RespuestaCrm {
  /** Cuándo armó el CRM esta respuesta. */
  actualizadoAl: string | null;
  /** Último día con datos de Meta en el CRM (YYYY-MM-DD). */
  ultimoDiaMeta: string | null;
  datos: unknown[];
}

/** Lee `{ timestamp_update, ultimo_dia_meta, datos }`. Devuelve null si no tiene esa forma. */
export function parseRespuestaCrm(raw: unknown): RespuestaCrm | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.datos)) return null;
  return {
    actualizadoAl: typeof r.timestamp_update === "string" ? r.timestamp_update : null,
    ultimoDiaMeta: typeof r.ultimo_dia_meta === "string" && ISO.test(r.ultimo_dia_meta) ? r.ultimo_dia_meta : null,
    datos: r.datos,
  };
}

export interface ClienteSemaforo {
  slug: string;
  nombre: string;
  rojas: number;
  amarillas: number;
  otras: number;
  principal: string | null;
  ultimoDiaMeta: string | null;
}

export function parseSemaforo(datos: unknown[]): ClienteSemaforo[] {
  const res: ClienteSemaforo[] = [];
  for (const d of datos) {
    const r = d as Record<string, unknown>;
    if (!r || typeof r !== "object" || !esSlugCliente(r.slug)) continue;
    res.push({
      slug: r.slug,
      nombre: texto(r.nombre) || r.slug,
      rojas: numeroONull(r.rojas) ?? 0,
      amarillas: numeroONull(r.amarillas) ?? 0,
      otras: numeroONull(r.otras) ?? 0,
      principal: r.principal ? texto(r.principal) : null,
      ultimoDiaMeta: typeof r.ultimo_dia_meta === "string" && ISO.test(r.ultimo_dia_meta) ? r.ultimo_dia_meta : null,
    });
  }
  return res;
}

export type ColorSemaforo = "rojo" | "amarillo" | "verde";
export const colorDeSemaforo = (c: Pick<ClienteSemaforo, "rojas" | "amarillas">): ColorSemaforo => (c.rojas > 0 ? "rojo" : c.amarillas > 0 ? "amarillo" : "verde");

export interface FilaVideo {
  comunidad: string;
  adId: string;
  anuncio: string;
  campana: string;
  inversion: number | null;
  impresiones: number | null;
  conversaciones: number | null;
  impConVideo: number | null;
  reproducciones3s: number | null;
  thruplays: number | null;
  hook: number | null;
  hold: number | null;
}

/** Hook = reproducciones de 3 s ÷ impresiones con video. Sin dato o sin impresiones: null (nunca 0). */
export function hookRate(repro3s: number | null, impConVideo: number | null): number | null {
  if (repro3s === null || impConVideo === null || impConVideo <= 0) return null;
  return repro3s / impConVideo;
}
/** Hold = thruplays ÷ reproducciones de 3 s. Sin dato o sin reproducciones: null (nunca 0). */
export function holdRate(thruplays: number | null, repro3s: number | null): number | null {
  if (thruplays === null || repro3s === null || repro3s <= 0) return null;
  return thruplays / repro3s;
}

export function parseVideo(datos: unknown[]): FilaVideo[] {
  const res: FilaVideo[] = [];
  for (const d of datos) {
    const r = d as Record<string, unknown>;
    if (!r || typeof r !== "object" || !texto(r.ad_id)) continue;
    const repro = numeroONull(r.reproducciones_3s);
    const thru = numeroONull(r.thruplays);
    const impVideo = numeroONull(r.imp_con_video);
    res.push({
      comunidad: texto(r.comunidad),
      adId: texto(r.ad_id),
      anuncio: texto(r.ad_nombre) || texto(r.ad_id),
      campana: texto(r.campana_nombre),
      inversion: numeroONull(r.inversion),
      impresiones: numeroONull(r.impresiones),
      conversaciones: numeroONull(r.conversaciones),
      impConVideo: impVideo,
      reproducciones3s: repro,
      thruplays: thru,
      hook: hookRate(repro, impVideo),
      hold: holdRate(thru, repro),
    });
  }
  return res;
}

export interface PasoEmbudo {
  orden: number;
  etiqueta: string;
  fuente: string;
  valor: number | null;
  nota: string;
}

export function parseEmbudo(datos: unknown[]): PasoEmbudo[] {
  const res: PasoEmbudo[] = [];
  for (const d of datos) {
    const r = d as Record<string, unknown>;
    if (!r || typeof r !== "object" || !texto(r.etiqueta)) continue;
    res.push({ orden: numeroONull(r.orden) ?? res.length + 1, etiqueta: texto(r.etiqueta), fuente: texto(r.fuente), valor: numeroONull(r.valor), nota: texto(r.nota) });
  }
  return res.sort((a, b) => a.orden - b.orden);
}

export interface FilaEvento {
  landing: string;
  evento: string;
  destino: string;
  eventos: number | null;
  visitantes: number | null;
}

export function parseEventos(datos: unknown[]): FilaEvento[] {
  const res: FilaEvento[] = [];
  for (const d of datos) {
    const r = d as Record<string, unknown>;
    if (!r || typeof r !== "object" || !texto(r.evento)) continue;
    res.push({ landing: texto(r.landing), evento: texto(r.evento), destino: texto(r.destino), eventos: numeroONull(r.eventos), visitantes: numeroONull(r.visitantes) });
  }
  return res;
}

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------

/** 0,1234 → «12,3 %». Sin dato: «—». */
export const formatoPorcentaje = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);
export const formatoNumero = (v: number | null) => (v === null ? "—" : v.toLocaleString("es-AR", { maximumFractionDigits: 0 }));
export const formatoPesos = (v: number | null) => (v === null ? "—" : `$ ${v.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`);
