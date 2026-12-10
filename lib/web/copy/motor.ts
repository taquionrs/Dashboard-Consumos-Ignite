/**
 * MOTOR DEL RECOMENDADOR DE COPYS
 * ----------------------------------------------------------------------------------------------------------------
 * No usa inteligencia artificial ni internet: es combinatoria y puntaje con las reglas de criterios.ts.
 *
 *  1. ARMAR: para cada receta aplicable al tipo de lugar, combina fragmentos del banco de la marca (y el texto de la
 *     versión A) en el orden que pide la receta. Si hay demasiadas combinaciones, sortea un subconjunto con una semilla.
 *  2. DESCARTAR: lo que no entra en el largo del lugar, repite palabras, usa tuteo, clichés o palabras que la marca evita,
 *     o es igual a la original.
 *  3. PUNTUAR: rúbrica de 0 a 100 (largo, claridad, acción, beneficio, voz, relación con la original, ajuste a la meta)
 *     menos penalizaciones.
 *  4. ELEGIR: las mejores, sin que se parezcan demasiado entre sí y con variedad de recetas.
 *
 * Es determinista: el mismo pedido da siempre las mismas sugerencias. Con otra `semilla` salen otras mezclas.
 * Sin dependencias: se puede copiar la carpeta lib/copy/ a otro proyecto.
 */
import { CLICHES, JERGA, LUGARES, MAX_COMBINACIONES_POR_RECETA, MAX_PARECIDO_ENTRE_SUGERENCIAS, MAX_POR_RECETA, METAS, PENALIZACIONES, PROTEGIDAS, RECETAS, RUBRICA, TUTEO, VERBOS_VOSEO } from "./criterios";
import { marcaDe } from "./marcas";
import type { Etiqueta, Fragmento, Meta, Pedido, Rol, Sugerencia, Tipo } from "./tipos";

// ---------- utilidades ----------
const sinAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Palabras sin acentos (para comparar). */
const palabras = (s: string) => sinAcentos(s).split(/[^a-z0-9]+/).filter(Boolean);
/** Palabras en minúscula conservando los acentos (el voseo se distingue por el acento: “mirá” no es “mira”). */
const palabrasConAcento = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const raiz = (w: string) => w.slice(0, 5);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function parecido(a: string, b: string): number {
  const A = new Set(palabras(a).map(raiz));
  const B = new Set(palabras(b).map(raiz));
  if (A.size === 0 && B.size === 0) return 1;
  let comun = 0;
  A.forEach((x) => { if (B.has(x)) comun++; });
  return comun / (A.size + B.size - comun);
}

/** Hash simple de un texto a un entero de 32 bits. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Generador de números al azar con semilla (mulberry32): mismo punto de partida, misma secuencia. */
function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Parte = { t: string; rol: Rol | "base"; tags: Etiqueta[]; verificar?: string };

// ---------- 1. ARMAR ----------
const minuscula = (s: string) => {
  const primera = s.split(/\s+/)[0].replace(/[^\p{L}\p{N}]/gu, "");
  return PROTEGIDAS.includes(primera) ? s : s.charAt(0).toLowerCase() + s.slice(1);
};
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Une las piezas de una mezcla. En títulos cada pieza va en su renglón (las colas se pegan al renglón anterior). */
function unir(partes: Parte[], variasLineas: boolean): string {
  const lineas: string[] = [];
  let previa = "";
  partes.forEach((p, i) => {
    let t = p.t.trim();
    if (i === 0) { lineas.push(t); previa = t; return; }
    if (/[,:]$/.test(previa)) t = minuscula(t);
    if (p.rol === "cola") {
      lineas[lineas.length - 1] = `${lineas[lineas.length - 1].replace(/[.!?]+$/, "")} ${t}`;
    } else if (variasLineas) {
      lineas.push(t);
    } else {
      const ult = lineas[lineas.length - 1];
      lineas[lineas.length - 1] = `${/[.!?,:]$/.test(ult) ? ult : `${ult}.`} ${t}`;
    }
    previa = t;
  });
  return mayuscula(lineas.join(variasLineas ? "\n" : " ").replace(/[ \t]+/g, " ").trim());
}

/** Todas las combinaciones de varios grupos de piezas (o un sorteo con semilla si son demasiadas). */
function combinar<T>(grupos: T[][], maximo: number, rnd: () => number): T[][] {
  if (grupos.some((g) => g.length === 0)) return [];
  const total = grupos.reduce((p, g) => p * g.length, 1);
  const armar = (n: number) => { const out: T[] = []; for (const g of grupos) { out.push(g[n % g.length]); n = Math.floor(n / g.length); } return out; };
  if (total <= maximo) return Array.from({ length: total }, (_, n) => armar(n));
  const vistos = new Set<number>();
  const out: T[][] = [];
  while (out.length < maximo) {
    const n = Math.floor(rnd() * total);
    if (vistos.has(n)) continue;
    vistos.add(n);
    out.push(armar(n));
  }
  return out;
}

// ---------- 2. DESCARTAR ----------
function motivoDeDescarte(texto: string, partes: Parte[], tipo: Tipo, original: string, evitar: string[]): string | null {
  const spec = LUGARES[tipo];
  const w = palabras(texto);
  if (w.length < spec.palabras.min || w.length > spec.palabras.max) return "largo";
  if (texto.split("\n").length > spec.lineas && tipo === "titulo") return "lineas";
  if (sinAcentos(texto).replace(/[^a-z0-9]+/g, " ").trim() === sinAcentos(original).replace(/[^a-z0-9]+/g, " ").trim()) return "igual";
  const plano = ` ${w.join(" ")} `;
  if (evitar.some((e) => plano.includes(` ${sinAcentos(e)} `))) return "evitar";
  const conAcento = new Set(palabrasConAcento(texto));
  if (TUTEO.some((t) => conAcento.has(t))) return "tuteo";
  for (const p of partes) {
    if (p.rol === "base") continue; // los clichés solo se revisan en lo que agrega el motor, no en la original
    const pp = ` ${palabras(p.t).join(" ")} `;
    if (CLICHES.some((c) => pp.includes(` ${palabras(c).join(" ")} `))) return "cliche";
  }
  const largas = w.filter((x) => x.length >= 5);
  if (new Set(largas).size !== largas.length) return "repite";
  if (!spec.admitePregunta && texto.includes("?")) return "pregunta";
  return null;
}

// ---------- 3. PUNTUAR ----------
function puntuar(texto: string, partes: Parte[], tipo: Tipo, marcaPalabras: string[], meta: Meta | string | undefined, original: string, incluir?: string) {
  const spec = LUGARES[tipo];
  const w = palabras(texto);
  const n = w.length;
  const acentuadas = palabrasConAcento(texto);
  const etiquetas = new Set<Etiqueta>(partes.filter((p) => p.rol !== "base").flatMap((p) => p.tags));
  const empiezaConVerbo = acentuadas.length > 0 && VERBOS_VOSEO.includes(acentuadas[0]);
  const tieneVerbo = acentuadas.some((x) => VERBOS_VOSEO.includes(x));
  if (empiezaConVerbo) etiquetas.add("accion");

  // longitud
  const { min, idealMin, idealMax, max } = spec.palabras;
  const longitud = clamp(n >= idealMin && n <= idealMax ? 1 : n < idealMin ? 0.4 + 0.6 * ((n - min) / Math.max(1, idealMin - min)) : 0.4 + 0.6 * ((max - n) / Math.max(1, max - idealMax)));

  // claridad
  const largoMedio = w.reduce((s, x) => s + x.length, 0) / Math.max(1, n);
  const oraciones = texto.split(/[.!?\n]+/).map((o) => palabras(o).length).filter(Boolean);
  const hayJerga = JERGA.some((j) => ` ${w.join(" ")} `.includes(` ${palabras(j).join(" ")} `));
  const oracionLarga = Math.max(0, ...oraciones) > 18;
  const claridad = hayJerga ? 0 : clamp(1 - (largoMedio - 5.2) / 3.5) * (oracionLarga ? 0.7 : 1);

  // acción
  const accion = empiezaConVerbo ? 1 : spec.pideVerbo ? 0.1 : tieneVerbo ? 0.8 : 0.65;

  // beneficio y concreción
  const aporta = (etiquetas.has("beneficio") ? 1 : 0) + (etiquetas.has("concreto") ? 1 : 0);
  const beneficio = aporta >= 2 ? 1 : aporta === 1 ? 0.75 : partes.some((p) => p.rol === "base") ? 0.5 : 0.3;

  // voz de marca
  const raices = new Set(w.map(raiz));
  const coinciden = marcaPalabras.filter((p) => raices.has(raiz(sinAcentos(p))));
  const voz = clamp(0.4 + 0.3 * new Set(coinciden.map((p) => raiz(sinAcentos(p)))).size);

  // relación con la original
  const s = parecido(texto, original);
  const relacion = spec.libre ? (s >= 0.9 ? 0.5 : 1) : s >= 0.9 ? 0.05 : s >= 0.6 ? 1 - ((s - 0.6) / 0.3) * 0.95 : s >= 0.12 ? 1 : 0.45 + (s / 0.12) * 0.55;

  // ajuste a la meta
  const pesos = (METAS as Record<string, { pesos: Partial<Record<Etiqueta, number>>; nombre: string }>)[meta ?? "any_click"] ?? METAS.any_click;
  let suma = 0;
  etiquetas.forEach((e) => { suma += pesos.pesos[e] ?? 0; });
  const metaScore = clamp(suma / 1.8);

  const partesPuntaje: Record<string, number> = { longitud, claridad, accion, beneficio, voz, relacion, meta: metaScore };
  let total = RUBRICA.reduce((t, r) => t + r.peso * partesPuntaje[r.id], 0);

  // penalizaciones y bonus
  if ((texto.match(/!/g) ?? []).length > 1) total -= PENALIZACIONES.exclamacionesRepetidas;
  if (texto.split(/[^\p{L}]+/u).some((x) => x.length >= 4 && x === x.toUpperCase() && x !== x.toLowerCase())) total -= PENALIZACIONES.palabraEnMayusculas;
  if (incluir && sinAcentos(texto).includes(sinAcentos(incluir.trim()))) total += PENALIZACIONES.incluyeLoPedido;

  // razones (lenguaje simple) y alertas
  const razones: string[] = [];
  if (longitud >= 0.9) razones.push(`Largo ideal: ${n} ${n === 1 ? "palabra" : "palabras"} (entre ${idealMin} y ${idealMax}).`);
  if (accion >= 0.95) razones.push("Empieza con un verbo de acción.");
  if (beneficio >= 0.95) razones.push("Dice qué se gana y es concreta.");
  else if (beneficio >= 0.7) razones.push("Aporta algo concreto o un beneficio.");
  if (voz >= 0.7 && coinciden.length) razones.push(`Usa el vocabulario de la marca (“${coinciden[0]}”).`);
  if (relacion >= 0.95 && s > 0) razones.push("Cambia lo justo respecto de la original.");
  else if (relacion >= 0.95) razones.push("Es una alternativa distinta de la original.");
  if (metaScore >= 0.7 && meta && (METAS as Record<string, unknown>)[meta]) razones.push(`Apunta a tu meta: ${(METAS as Record<string, { nombre: string }>)[meta].nombre.toLowerCase()}.`);
  if (claridad >= 0.9 && razones.length < 4) razones.push("Palabras simples y oraciones cortas.");
  const alertas: string[] = [];
  partes.forEach((p) => p.verificar && alertas.push(`Verificá que sea cierto: ${p.verificar}`));
  if (n > Math.ceil((idealMax + max) / 2)) alertas.push("Es larga para el celular: mirá cómo se ve antes de usarla.");
  if (s >= 0.6 && s < 0.9) alertas.push("Se parece bastante a la original: puede que la diferencia sea chica para medir.");

  return { puntaje: Math.round(clamp(total, 0, 100)), razones: razones.slice(0, 4), alertas };
}

// ---------- 4. ELEGIR ----------
/** Para qué tipo de lugar sirve una clave de texto editable (null: ese lugar no se recomienda). */
export { tipoDeLugar } from "./criterios";

export function recomendar(p: Pedido): Sugerencia[] {
  const marca = marcaDe(p.marca);
  if (!marca) return [];
  const original = p.original.replace(/\r/g, "").trim();
  const cantidad = p.cantidad ?? 6;
  const semilla = p.semilla ?? 0;
  const rnd = azar(hash(`${marca.slug}|${p.tipo}|${original}|${p.meta ?? ""}|${p.incluir ?? ""}`) ^ Math.imul(semilla, 2654435761));
  const evitar = marca.evitar;

  const pool = (rol: Rol | "base"): Parte[] => {
    if (rol === "base") return original ? [{ t: original.replace(/\n+/g, p.tipo === "titulo" ? "\n" : " "), rol: "base", tags: [] }] : [];
    return marca.fragmentos.filter((fr: Fragmento) => fr.rol === rol && fr.tipos.includes(p.tipo)).map((fr) => ({ t: fr.t, rol, tags: fr.tags, verificar: fr.verificar }));
  };

  type Candidata = Sugerencia & { _clave: string; _receta: string; _orden: number };
  const candidatas = new Map<string, Candidata>();
  for (const receta of RECETAS.filter((r) => r.tipos.includes(p.tipo))) {
    for (const partes of combinar(receta.roles.map(pool), MAX_COMBINACIONES_POR_RECETA, rnd)) {
      const texto = unir(partes, p.tipo === "titulo");
      if (motivoDeDescarte(texto, partes, p.tipo, original, evitar)) continue;
      const clave = sinAcentos(texto).replace(/[^a-z0-9]+/g, " ").trim();
      const r = puntuar(texto, partes, p.tipo, marca.palabras, p.meta, original, p.incluir);
      const previa = candidatas.get(clave);
      if (previa && previa.puntaje >= r.puntaje) continue;
      // con semilla distinta de 0, un pequeño ruido deja salir mezclas buenas que quedaban justo debajo
      candidatas.set(clave, { texto, puntaje: r.puntaje, receta: receta.nombre, razones: r.razones, alertas: r.alertas, _clave: clave, _receta: receta.id, _orden: r.puntaje + (semilla > 0 ? rnd() * 6 : 0) });
    }
  }

  const ordenadas = [...candidatas.values()].sort((a, b) => b._orden - a._orden || a._clave.localeCompare(b._clave));
  const elegidas: Candidata[] = [];
  const porReceta = new Map<string, number>();
  const intentar = (maxReceta: number, maxParecido: number) => {
    for (const c of ordenadas) {
      if (elegidas.length >= cantidad) return;
      if (elegidas.includes(c)) continue;
      if ((porReceta.get(c._receta) ?? 0) >= maxReceta) continue;
      if (elegidas.some((e) => parecido(e.texto, c.texto) > maxParecido)) continue;
      elegidas.push(c);
      porReceta.set(c._receta, (porReceta.get(c._receta) ?? 0) + 1);
    }
  };
  intentar(MAX_POR_RECETA, MAX_PARECIDO_ENTRE_SUGERENCIAS);
  if (elegidas.length < cantidad) intentar(MAX_POR_RECETA + 2, 0.85);

  elegidas.sort((a, b) => b._orden - a._orden || a._clave.localeCompare(b._clave));
  return elegidas.map(({ texto, puntaje, receta, razones, alertas }) => ({ texto, puntaje, receta, razones, alertas }));
}
