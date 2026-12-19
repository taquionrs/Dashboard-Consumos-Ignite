/**
 * Proyectado vs. ejecutado de la tabla «Segmentación: Meta» (Cuentas). Lógica pura, sin red: se prueba en tests/segmentacion.test.ts.
 *
 * «Proyectado» = el presupuesto configurado en Meta. Si la campaña tiene presupuesto propio (CBO / Advantage+ campaña) manda el de la
 * campaña y se muestra una vez por campaña; si no, el presupuesto está en cada conjunto y manda el del conjunto.
 * «Ejecutado» = el gasto del período elegido. Ritmo y remanente se calculan igual que en Finanzas:
 *   consumido % = ejecutado ÷ proyectado · ritmo ideal = día actual ÷ días del período · remanente = proyectado − ejecutado.
 *
 * Unidades de Windsor (catálogo del conector facebook, 2026-12-19): los presupuestos DIARIOS y el TOTAL del conjunto vienen en la
 * unidad mínima de la moneda (centavos); el TOTAL de la campaña viene en la unidad principal (pesos). Acá todo se normaliza a pesos.
 */

export type NivelPresupuesto = "campaña" | "conjunto";
export type TipoPresupuesto = "diario" | "total";

export interface PresupuestoMeta {
  nivel: NivelPresupuesto;
  tipo: TipoPresupuesto;
  /** En pesos: por día si tipo = diario, del total si tipo = total. */
  monto: number;
}

/** Valores crudos de Windsor de un conjunto y su campaña (0 o ausente = sin presupuesto en ese nivel). */
export interface PresupuestosCrudos {
  campaignDaily?: unknown;
  campaignLifetime?: unknown;
  adsetDaily?: unknown;
  adsetLifetime?: unknown;
}

const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** De los 4 valores de Windsor, el presupuesto que manda: el de la campaña si lo tiene; si no, el del conjunto. null = ninguno informado. */
export function resolverPresupuesto(c: PresupuestosCrudos): PresupuestoMeta | null {
  const cd = num(c.campaignDaily);
  const cl = num(c.campaignLifetime);
  if (cd > 0) return { nivel: "campaña", tipo: "diario", monto: cd / 100 };
  if (cl > 0) return { nivel: "campaña", tipo: "total", monto: cl };
  const ad = num(c.adsetDaily);
  const al = num(c.adsetLifetime);
  if (ad > 0) return { nivel: "conjunto", tipo: "diario", monto: ad / 100 };
  if (al > 0) return { nivel: "conjunto", tipo: "total", monto: al / 100 };
  return null;
}

/** Proyectado del período: el diario por los días del período; el total, tal cual (es del conjunto/campaña, no del período). */
export function proyectadoDelPeriodo(p: PresupuestoMeta, diasDelPeriodo: number): number {
  return p.tipo === "diario" ? p.monto * Math.max(1, diasDelPeriodo) : p.monto;
}

export type EstadoEjecucion = "en-ritmo" | "sobre-ritmo" | "bajo-ritmo" | "excedido";

export interface Ejecucion {
  proyectado: number;
  ejecutado: number;
  /** Ejecutado ÷ proyectado, en %. */
  consumidoPct: number;
  /** Lo que «debería» llevar consumido a esta altura del período, en %. */
  idealPct: number;
  /** Proyectado − ejecutado (negativo = se pasó). */
  remanente: number;
  estado: EstadoEjecucion;
}

/**
 * Mismo criterio que Finanzas (statusForBudgetSpend): se proyecta el cierre al ritmo actual (gasto por día × días del período) y se lo compara con
 * el proyectado: más de 110 % = sobre-ritmo, menos de 85 % = bajo-ritmo. Si ya gastó más que el proyectado, «se pasó».
 */
export function calcularEjecucion(proyectado: number, ejecutado: number, diaActual: number, diasDelPeriodo: number): Ejecucion | null {
  if (!(proyectado > 0)) return null;
  const dias = Math.max(1, diasDelPeriodo);
  const hoy = Math.min(Math.max(diaActual, 1), dias);
  const consumidoPct = (ejecutado / proyectado) * 100;
  const cierre = (ejecutado / hoy) * dias;
  const ratio = cierre / proyectado;
  const estado: EstadoEjecucion = consumidoPct > 100 ? "excedido" : ratio > 1.1 ? "sobre-ritmo" : ratio < 0.85 ? "bajo-ritmo" : "en-ritmo";
  return { proyectado, ejecutado, consumidoPct, idealPct: (hoy / dias) * 100, remanente: proyectado - ejecutado, estado };
}

export const ESTADO_EJECUCION_LABEL: Record<EstadoEjecucion, string> = {
  "en-ritmo": "En ritmo",
  "sobre-ritmo": "Sobre-ritmo",
  "bajo-ritmo": "Bajo-ritmo",
  excedido: "Se pasó",
};

/** Una línea de la tabla: o un conjunto, o el resumen de una campaña con presupuesto propio (CBO) que agrupa a sus conjuntos. */
export type FilaSegmentacion<T> =
  | { tipo: "campana"; clave: string; accountId: string; campaignId: string; campaignName: string; presupuesto: PresupuestoMeta; gasto: number; conjuntos: number }
  | { tipo: "conjunto"; clave: string; c: T };

interface ConjuntoBase {
  accountId: string;
  campaignId: string;
  campaignName: string;
  adsetId: string;
  spend: number;
  presupuesto?: PresupuestoMeta;
}

/**
 * Arma las líneas de la tabla en el orden que ya traen los conjuntos. Cuando el presupuesto es de la campaña, antes de su primer conjunto se
 * agrega una línea con el presupuesto y el gasto de TODA la campaña y se juntan debajo todos sus conjuntos: así el proyectado no se repite
 * en cada conjunto ni se suma dos veces. `todos` = todos los conjuntos con gasto (sin el filtro «Solo con actividad») para el gasto de la campaña.
 */
export function armarFilas<T extends ConjuntoBase>(lista: T[], todos: T[]): FilaSegmentacion<T>[] {
  const gastoCampana = new Map<string, number>();
  const cantidad = new Map<string, number>();
  for (const c of todos) {
    const k = `${c.accountId}:${c.campaignId}`;
    gastoCampana.set(k, (gastoCampana.get(k) ?? 0) + c.spend);
    cantidad.set(k, (cantidad.get(k) ?? 0) + 1);
  }
  const out: FilaSegmentacion<T>[] = [];
  const emitidas = new Set<string>();
  for (const c of lista) {
    const k = `${c.accountId}:${c.campaignId}`;
    if (c.presupuesto?.nivel === "campaña" && c.campaignId) {
      if (emitidas.has(k)) continue;
      emitidas.add(k);
      out.push({ tipo: "campana", clave: `camp:${k}`, accountId: c.accountId, campaignId: c.campaignId, campaignName: c.campaignName, presupuesto: c.presupuesto, gasto: gastoCampana.get(k) ?? 0, conjuntos: cantidad.get(k) ?? 0 });
      for (const h of lista) if (`${h.accountId}:${h.campaignId}` === k) out.push({ tipo: "conjunto", clave: `${h.accountId}:${h.adsetId}`, c: h });
    } else {
      out.push({ tipo: "conjunto", clave: `${c.accountId}:${c.adsetId}`, c });
    }
  }
  return out;
}

/** Recorta a N conjuntos (las líneas de campaña no cuentan para el límite, pero no se corta una campaña sin su conjunto). */
export function primerosConjuntos<T>(filas: FilaSegmentacion<T>[], n: number): FilaSegmentacion<T>[] {
  const out: FilaSegmentacion<T>[] = [];
  let vistos = 0;
  for (const f of filas) {
    if (f.tipo === "conjunto") {
      if (vistos >= n) break;
      vistos++;
    }
    out.push(f);
  }
  while (out.length && out[out.length - 1].tipo === "campana") out.pop();
  return out;
}
