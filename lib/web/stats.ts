// Estadística para comparar dos variantes (proporciones de conversión).

// Función de distribución normal estándar (aproximación de Abramowitz y Stegun).
export function normalCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export type Comparison = { lift: number | null; confidence: number | null; z: number | null };

/** Compara B contra A: mejora relativa y confianza (1 - valor p, prueba de dos colas). */
export function compare(aConv: number, aN: number, bConv: number, bN: number): Comparison {
  if (aN === 0 || bN === 0) return { lift: null, confidence: null, z: null };
  const pa = aConv / aN;
  const pb = bConv / bN;
  const lift = pa > 0 ? (pb - pa) / pa : null;
  const pooled = (aConv + bConv) / (aN + bN);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / aN + 1 / bN));
  if (se === 0) return { lift, confidence: null, z: null };
  const z = (pb - pa) / se;
  return { lift, z, confidence: 2 * normalCdf(Math.abs(z)) - 1 };
}

/**
 * Visitantes por variante para detectar una mejora relativa `mde` (por defecto 20 %)
 * con 95 % de confianza y 80 % de potencia. Si todavía no hay conversión, se asume 5 %.
 */
export function sampleSize(baseRate: number, mde = 0.2) {
  const p = baseRate > 0 ? baseRate : 0.05;
  const delta = p * mde;
  return Math.ceil((2 * 7.85 * p * (1 - p)) / (delta * delta));
}

export const pct = (x: number | null | undefined, digits = 1) => (x == null || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits).replace(".", ",")} %`);
export const signedPct = (x: number | null | undefined) => (x == null ? "—" : `${x >= 0 ? "+" : ""}${(x * 100).toFixed(0)} %`);

/** Confianza para mostrar: nunca "100 %" (no existe certeza total). */
export const fmtConf = (c: number | null | undefined) => (c == null ? "—" : c >= 0.995 ? "más de 99 %" : `${Math.round(c * 100)} %`);

// ---------- Enfoque bayesiano: "probabilidad de ser mejor" ----------
const normalPdf = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);

/** Posterior de la conversión de una versión: Beta(conversiones + 1, no conversiones + 1), aproximada por una normal. */
function posterior(conv: number, n: number) {
  const m = (conv + 1) / (n + 2);
  return { m, v: (m * (1 - m)) / (n + 3) };
}

export type Bayes = { probBest: number | null; expectedLoss: number | null };

/**
 * Probabilidad de que la versión B sea mejor que la A, y pérdida esperada de elegir B (en puntos de conversión,
 * como proporción: 0,01 = 1 punto). Partimos de una creencia neutra (1 conversión y 1 no conversión) y aproximamos
 * la diferencia de las dos Beta por una normal: sirve bien desde unas decenas de visitas por versión.
 */
export function bayes(aConv: number, aN: number, bConv: number, bN: number): Bayes {
  if (aN === 0 || bN === 0) return { probBest: null, expectedLoss: null };
  const a = posterior(aConv, aN);
  const b = posterior(bConv, bN);
  const mu = b.m - a.m;
  const sigma = Math.sqrt(a.v + b.v);
  const z = mu / sigma;
  const probBest = normalCdf(z);
  const expectedLoss = sigma * normalPdf(z) - mu * (1 - normalCdf(z));
  return { probBest, expectedLoss: Math.max(0, expectedLoss) };
}

/** Probabilidad para mostrar: nunca 0 % ni 100 % (no hay certeza total). */
export const fmtProb = (p: number | null | undefined) => (p == null ? "—" : p >= 0.995 ? "más de 99 %" : p <= 0.005 ? "menos de 1 %" : `${Math.round(p * 100)} %`);

/** Puntos de conversión para mostrar: 0,004 → "0,4 puntos". */
export const fmtPoints = (x: number | null | undefined) => (x == null ? "—" : x < 0.0001 ? "casi 0 puntos" : `${(x * 100).toFixed(x < 0.001 ? 2 : 1).replace(".", ",")} puntos`);
