/**
 * «Proyectado del mes»: presupuesto de la hoja maestra contra lo gastado, por cuenta, y la semana cerrada contra la anterior.
 * Sin dependencias del servidor, para poder probarlo.
 *
 * De quién es una campaña: si su nombre dice una comunidad, es de esa comunidad (varias comparten cuenta publicitaria);
 * si no, de su cuenta publicitaria. En las filas de la hoja sin campaña con gasto, vale la columna "cliente".
 */
import { CLIENTES_COMUNIDADES, compacto } from "./clientesComunidades";
import { budgetKey, normAccountId } from "./matchKeys";

export type Columna = "meta" | "google" | "linkedin" | "otras";

export interface FilaHoja { cliente: string; plataforma: string; cuenta: string; campana: string; presupuesto: number }
export interface GastoCampana { plataforma: string; accountId: string; accountName: string; campaignName: string; spend: number }

export interface Montos { proyectado: number; gastado: number }
export interface CampanaProyectada extends Montos { columna: Columna; nombre: string }
export interface ClienteProyectado extends Montos {
  id: string;
  nombre: string;
  porPlataforma: Record<Columna, Montos>;
  campanas: CampanaProyectada[];
}

export function columnaDe(plataforma: string): Columna {
  const p = plataforma.toLowerCase();
  if (/meta|facebook|instagram/.test(p)) return "meta";
  if (/google|youtube/.test(p)) return "google";
  if (p.includes("linkedin")) return "linkedin";
  return "otras";
}

/** Fragmentos (solo letras y números) que hacen que una campaña o un nombre de cliente sea de una comunidad. */
const EXTRA: Record<string, string[]> = { "La Escapada": ["escapada"], "Todo un País": ["todounpais"], "Todos Valemos lo Mismo": ["valemoslomismo"], "Enfoque Federal": ["enfoquefederal"], "Sergio Doval": ["sergiodoval"] };
const COMUNIDADES: { nombre: string; claves: string[] }[] = [
  ...CLIENTES_COMUNIDADES.map((c) => ({ nombre: c.nombre, claves: [...c.campanas.map(compacto), ...(EXTRA[c.nombre] ?? [])] })),
  ...Object.entries(EXTRA).filter(([n]) => !CLIENTES_COMUNIDADES.some((c) => c.nombre === n)).map(([nombre, claves]) => ({ nombre, claves })),
];

export function cuentaDe(campana: string, respaldo: string): string {
  for (const texto of [campana, respaldo]) {
    const t = compacto(texto);
    const c = COMUNIDADES.find((x) => x.claves.some((k) => t.includes(k)));
    if (c) return c.nombre;
  }
  return respaldo.trim() || "Sin nombre de cuenta";
}

export const idDe = (nombre: string) => compacto(nombre) || "sinnombre";
const vacio = (): Record<Columna, Montos> => ({ meta: { proyectado: 0, gastado: 0 }, google: { proyectado: 0, gastado: 0 }, linkedin: { proyectado: 0, gastado: 0 }, otras: { proyectado: 0, gastado: 0 } });

export function armarProyectado(filas: FilaHoja[], gastos: GastoCampana[]): { clientes: ClienteProyectado[] } {
  const conCampanas = new Set(filas.filter((f) => f.campana).map((f) => normAccountId(f.cuenta)));
  const vigentes = filas.filter((f) => f.campana || !conCampanas.has(normAccountId(f.cuenta)));
  const nombreDeCuenta = new Map(gastos.map((g) => [normAccountId(g.accountId), g.accountName]));

  const clientes = new Map<string, ClienteProyectado>();
  const porCampana = new Map<string, { cliente: ClienteProyectado; campana: CampanaProyectada }>();
  const de = (nombre: string) => {
    let c = clientes.get(idDe(nombre));
    if (!c) clientes.set(idDe(nombre), (c = { id: idDe(nombre), nombre, proyectado: 0, gastado: 0, porPlataforma: vacio(), campanas: [] }));
    return c;
  };
  const anotar = (cliente: ClienteProyectado, campana: CampanaProyectada, campo: keyof Montos, v: number) => {
    campana[campo] += v;
    cliente[campo] += v;
    cliente.porPlataforma[campana.columna][campo] += v;
  };
  const campanaDe = (clave: string, nombreCliente: string, columna: Columna, nombre: string) => {
    let hit = porCampana.get(clave);
    if (!hit) {
      const cliente = de(nombreCliente);
      const campana = { columna, nombre, proyectado: 0, gastado: 0 };
      cliente.campanas.push(campana);
      porCampana.set(clave, (hit = { cliente, campana }));
    }
    return hit;
  };

  for (const f of vigentes) {
    const cuenta = nombreDeCuenta.get(normAccountId(f.cuenta)) || f.cliente;
    const nombreCliente = f.campana ? cuentaDe(f.campana, cuenta) : cuentaDe("", f.cliente || cuenta);
    // Las filas de la hoja anual son por cliente (sin cuenta publicitaria): cada cliente y plataforma tiene su renglón.
    const columna = columnaDe(f.plataforma);
    const porCliente = !f.cuenta && !f.campana;
    const clave = porCliente ? `cliente:${idDe(nombreCliente)}:${columna}` : f.campana ? budgetKey(f.cuenta, f.campana) : `${normAccountId(f.cuenta)}:`;
    const hit = campanaDe(clave, nombreCliente, columna, porCliente ? "Presupuesto cargado en la hoja" : f.campana || "Cuenta completa (sin campaña en la hoja)");
    anotar(hit.cliente, hit.campana, "proyectado", f.presupuesto);
  }

  for (const g of gastos) {
    if (!(g.spend > 0)) continue;
    const nombreCliente = cuentaDe(g.campaignName, g.accountName);
    const exacta = porCampana.get(budgetKey(g.accountId, g.campaignName));
    const general = porCampana.get(`${normAccountId(g.accountId)}:`);
    const hit = exacta ?? (general && general.cliente.id === idDe(nombreCliente) ? general : campanaDe(budgetKey(g.accountId, g.campaignName), nombreCliente, columnaDe(g.plataforma), g.campaignName));
    anotar(hit.cliente, hit.campana, "gastado", g.spend);
  }

  const porMonto = (a: Montos, b: Montos) => b.proyectado - a.proyectado || b.gastado - a.gastado;
  const lista = [...clientes.values()].sort(porMonto);
  lista.forEach((c) => c.campanas.sort(porMonto));
  return { clientes: lista };
}

/** Meses que se pueden mirar: el actual y los 6 anteriores ("AAAA-MM"), del más nuevo al más viejo. Nunca uno futuro. */
export function mesesElegibles(hoy: string): string[] {
  const [y, m] = hoy.split("-").map(Number);
  return [0, -1, -2, -3, -4, -5, -6].map((d) => new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7));
}

export interface ProyectadoRespuesta { mes: string; hasta: string | null; clientes: ClienteProyectado[]; filasHoja?: string[]; warnings?: string[] }

/** Desde este mes el presupuesto sale de la hoja anual por cliente (pestaña PARA_PULSO); los anteriores, de la hoja maestra. */
export const PRIMER_MES_HOJA_ANUAL = "2026-12";

export interface FilaCliente { cliente: string; plataforma: string; mes: string; presupuesto: number }

/** Filas de un mes de la hoja anual y los clientes que trae, en el orden de la hoja. */
export function deHojaAnual(rows: FilaCliente[], mes: string): { filas: FilaHoja[]; nombres: string[] } {
  const filas = rows.filter((r) => r.mes === mes && r.cliente && r.presupuesto > 0)
    .map((r) => ({ cliente: r.cliente, plataforma: r.plataforma, cuenta: "", campana: "", presupuesto: r.presupuesto }));
  const nombres = new Map<string, string>();
  for (const f of filas) {
    const n = cuentaDe("", f.cliente);
    if (!nombres.has(idDe(n))) nombres.set(idDe(n), n);
  }
  return { filas, nombres: [...nombres.values()] };
}

// ---------------------------------------------------------------------------
// Semana cerrada (lunes a domingo) contra la anterior
// ---------------------------------------------------------------------------

export const sumarDias = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);

/** Lunes de las últimas 8 semanas ya terminadas, de la más nueva a la más vieja. */
export function semanasCerradas(hoy: string): string[] {
  const dia = (new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const ultima = sumarDias(hoy, -dia - 7);
  return Array.from({ length: 8 }, (_, i) => sumarDias(ultima, -7 * i));
}

/** Los últimos 14 días ya terminados (sin contar hoy), del más nuevo al más viejo. */
export const diasCerrados = (hoy: string): string[] => Array.from({ length: 14 }, (_, i) => sumarDias(hoy, -1 - i));

export interface Metricas { inversion: number; inversionMeta: number; impresiones: number; clics: number; seguidores: number | null }
export interface FilaDia { plataforma: string; accountId: string; accountName: string; campaignName: string; date: string; spend: number; impressions: number; clicks: number }
/** Seguidores ganados por campaña en una semana (solo Meta). */
export interface Seguidores { accountId: string; campaignName: string; semana: "actual" | "anterior"; cantidad: number }
export interface CampanaSemana { nombre: string; columna: Columna; actual: Metricas; anterior: Metricas }
export interface ClienteSemana { id: string; nombre: string; actual: Metricas; anterior: Metricas; campanas: CampanaSemana[] }
export interface SemanaRespuesta { desde: string; hasta: string; anteriorDesde: string; anteriorHasta: string; clientes: ClienteSemana[]; warnings?: string[] }

export const metricasVacias = (seguidores: number | null = 0): Metricas => ({ inversion: 0, inversionMeta: 0, impresiones: 0, clics: 0, seguidores });
export function sumarMetricas(a: Metricas, b: Metricas): Metricas {
  return {
    inversion: a.inversion + b.inversion, inversionMeta: a.inversionMeta + b.inversionMeta,
    impresiones: a.impresiones + b.impresiones, clics: a.clics + b.clics,
    seguidores: a.seguidores === null || b.seguidores === null ? null : a.seguidores + b.seguidores,
  };
}

/** Sin inversión ni impresiones no es un «cero»: no tenemos datos de ese período. */
export const hayDatos = (m: Metricas) => m.inversion > 0 || m.impresiones > 0;

/**
 * Un período contra el mismo de la semana anterior: `dias` es 7 para la semana y 1 para un solo día.
 * `seguidores` null = no se pudieron consultar: se muestran sin dato, nunca en cero.
 */
export function armarSemana(filas: FilaDia[], seguidores: Seguidores[] | null, desde: string, dias = 7): ClienteSemana[] {
  const sin = seguidores === null ? null : 0;
  const campanas = new Map<string, CampanaSemana & { cliente: string }>();
  const de = (accountId: string, accountName: string, campaignName: string, columna: Columna) => {
    const clave = budgetKey(accountId, campaignName);
    let c = campanas.get(clave);
    if (!c) campanas.set(clave, (c = { nombre: campaignName, columna, cliente: cuentaDe(campaignName, accountName), actual: metricasVacias(sin), anterior: metricasVacias(sin) }));
    return c;
  };
  const anteriorDesde = sumarDias(desde, -7);
  for (const f of filas) {
    const esActual = f.date >= desde && f.date <= sumarDias(desde, dias - 1);
    if (!esActual && !(f.date >= anteriorDesde && f.date <= sumarDias(anteriorDesde, dias - 1))) continue;
    if (!(f.spend > 0 || f.impressions > 0)) continue;
    const col = columnaDe(f.plataforma);
    const m = de(f.accountId, f.accountName, f.campaignName, col)[esActual ? "actual" : "anterior"];
    m.inversion += f.spend;
    if (col === "meta") m.inversionMeta += f.spend;
    m.impresiones += f.impressions;
    m.clics += f.clicks;
  }
  for (const s of seguidores ?? []) {
    const c = campanas.get(budgetKey(s.accountId, s.campaignName));
    if (c) c[s.semana].seguidores = (c[s.semana].seguidores ?? 0) + s.cantidad;
  }

  const clientes = new Map<string, ClienteSemana>();
  for (const { cliente, ...c } of campanas.values()) {
    let x = clientes.get(idDe(cliente));
    if (!x) clientes.set(idDe(cliente), (x = { id: idDe(cliente), nombre: cliente, actual: metricasVacias(sin), anterior: metricasVacias(sin), campanas: [] }));
    x.actual = sumarMetricas(x.actual, c.actual);
    x.anterior = sumarMetricas(x.anterior, c.anterior);
    x.campanas.push(c);
  }
  const lista = [...clientes.values()].sort((a, b) => b.actual.inversion - a.actual.inversion);
  lista.forEach((c) => c.campanas.sort((a, b) => b.actual.inversion - a.actual.inversion));
  return lista;
}

// ---------------------------------------------------------------------------
// Seguidores totales de cada red (orgánico + pauta)
// ---------------------------------------------------------------------------

/** Las filas y el orden de la tabla que pidió Cuentas: aparecen siempre, aunque no tengan datos. */
export const FILAS_FIJAS = ["Todo un País", "La Escapada", "El Enjambre", "Todos Valemos lo Mismo", "Cortado en Jarrito"];

export interface CuentaRed { plataforma: string; accountId: string; nombre: string; seguidores: number | null; seguidoresNuevos: number | null }
export interface FilaSeguidores { clienteId: string; red: string; nombre: string; total: number | null; nuevos: number | null; antes: number | null }
export interface SeguidoresRespuesta { desde: string; cuentas: FilaSeguidores[]; warnings?: string[] }

export function armarSeguidores(actual: CuentaRed[], anterior: CuentaRed[]): FilaSeguidores[] {
  const previas = new Map(anterior.map((c) => [`${c.plataforma}:${c.accountId}`, c]));
  return actual
    .map((c) => ({
      clienteId: idDe(cuentaDe(c.nombre, c.nombre)),
      red: c.plataforma,
      nombre: c.nombre,
      total: c.seguidores,
      nuevos: c.seguidoresNuevos,
      antes: previas.get(`${c.plataforma}:${c.accountId}`)?.seguidoresNuevos ?? null,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.red.localeCompare(b.red));
}
