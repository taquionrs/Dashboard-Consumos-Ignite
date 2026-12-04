import type { AdRow } from "./types";
import { campanaEsDeCliente, type ClienteComunidad } from "./clientesComunidades";

/**
 * Resumen de las métricas por anuncio de un cliente/comunidad (vista Cuentas, pestaña de cada cliente) y ranking
 * de sus mejores y peores anuncios. Código puro: lo usan la pantalla y los tests.
 *
 * Las métricas son las mismas que se ven en cada anuncio de Medios → Anuncios: gasto, impresiones, clics, CTR,
 * CPC, CPM, resultados, costo por resultado, seguidores ganados y costo por seguidor.
 */

/** Mínimos para que un anuncio entre al ranking (con pocos datos los promedios engañan). */
export const MIN_IMPRESIONES_RANKING = 1000;
export const MIN_SEGUIDORES_RANKING = 5;
export const TAMANO_RANKING = 5;

export interface ResumenAnuncios {
  anuncios: number;
  gasto: number;
  impresiones: number;
  clics: number;
  /** %, clics ÷ impresiones. null si no hay impresiones. */
  ctr: number | null;
  /** Gasto ÷ clics. null si no hay clics. */
  cpc: number | null;
  /** Gasto ÷ impresiones × 1000. null si no hay impresiones. */
  cpm: number | null;
  resultados: number;
  costoResultado: number | null;
  /** null = ningún anuncio trajo el dato (la métrica no se pudo leer). */
  seguidores: number | null;
  costoSeguidor: number | null;
}

export function anunciosDeCliente(ads: AdRow[], cli: ClienteComunidad): AdRow[] {
  return ads.filter((a) => campanaEsDeCliente(a, cli));
}

const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

export function resumirAnuncios(ads: AdRow[]): ResumenAnuncios {
  let gasto = 0;
  let impresiones = 0;
  let clics = 0;
  let resultados = 0;
  let seguidores = 0;
  let gastoConSeguidores = 0;
  let conDato = 0;
  for (const a of ads) {
    gasto += num(a.spend);
    impresiones += num(a.impressions);
    clics += num(a.clicks);
    resultados += num(a.conversions);
    if (a.followers !== undefined) {
      conDato++;
      seguidores += num(a.followers);
      gastoConSeguidores += num(a.spend);
    }
  }
  return {
    anuncios: ads.length,
    gasto,
    impresiones,
    clics,
    ctr: impresiones > 0 ? (clics / impresiones) * 100 : null,
    cpc: clics > 0 ? gasto / clics : null,
    cpm: impresiones > 0 ? (gasto / impresiones) * 1000 : null,
    resultados,
    costoResultado: resultados > 0 ? gasto / resultados : null,
    seguidores: conDato > 0 ? seguidores : null,
    costoSeguidor: conDato > 0 && seguidores > 0 ? gastoConSeguidores / seguidores : null,
  };
}

/**
 * Nombre del anuncio sin el nombre de su campaña cuando empieza con él (los anuncios suelen llamarse «<campaña>_POST_NOMBRE»):
 * en la lista queda «POST_NOMBRE» y la campaña va aparte. Si no empieza con la campaña, el nombre queda tal cual.
 */
export function nombreCorto(adName: string, campaignName: string): string {
  const a = adName.trim();
  const c = campaignName.trim();
  if (c && a.length > c.length && a.toLowerCase().startsWith(c.toLowerCase())) {
    const resto = a.slice(c.length).replace(/^[s_-–—:|]+/, "");
    if (resto) return resto;
  }
  return a;
}

export type OrdenRanking = "ctr" | "cpc" | "seguidor";

export const ORDENES: { key: OrdenRanking; label: string; criterio: string }[] = [
  { key: "ctr", label: "CTR", criterio: `Mayor CTR es mejor. Solo anuncios con al menos ${MIN_IMPRESIONES_RANKING.toLocaleString("es-AR")} impresiones.` },
  { key: "cpc", label: "CPC", criterio: `Menor costo por clic es mejor. Solo anuncios con al menos ${MIN_IMPRESIONES_RANKING.toLocaleString("es-AR")} impresiones y algún clic.` },
  { key: "seguidor", label: "Costo por seguidor", criterio: `Menor costo por seguidor es mejor. Solo anuncios con al menos ${MIN_SEGUIDORES_RANKING} seguidores ganados.` },
];

/** Valor con el que se ordena (menor = mejor) o null si el anuncio no entra al ranking. */
function puntaje(a: AdRow, orden: OrdenRanking): number | null {
  switch (orden) {
    case "ctr":
      return num(a.impressions) >= MIN_IMPRESIONES_RANKING ? -(num(a.clicks) / num(a.impressions)) : null;
    case "cpc":
      return num(a.impressions) >= MIN_IMPRESIONES_RANKING && num(a.clicks) > 0 ? num(a.spend) / num(a.clicks) : null;
    case "seguidor":
      return (a.followers ?? 0) >= MIN_SEGUIDORES_RANKING && num(a.spend) > 0 ? num(a.spend) / (a.followers as number) : null;
  }
}

/** Hasta TAMANO_RANKING mejores y hasta TAMANO_RANKING peores (el peor primero), sin repetir un anuncio en las dos listas. */
export function rankear(ads: AdRow[], orden: OrdenRanking): { mejores: AdRow[]; peores: AdRow[]; elegibles: number } {
  const lista = ads
    .map((a) => ({ a, p: puntaje(a, orden) }))
    .filter((x): x is { a: AdRow; p: number } => x.p !== null)
    .sort((x, y) => x.p - y.p)
    .map((x) => x.a);
  // Con pocos anuncios se parte la lista al medio para que las dos listas tengan algo (con 1 solo, es "el mejor").
  const n = lista.length <= 1 ? lista.length : Math.min(TAMANO_RANKING, Math.floor(lista.length / 2));
  const mejores = lista.slice(0, n);
  const peores = lista.length <= 1 ? [] : lista.slice(-n).reverse();
  return { mejores, peores, elegibles: lista.length };
}
