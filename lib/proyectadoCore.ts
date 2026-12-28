/**
 * «Proyectado del mes»: lo cargado en la hoja maestra de proyectados, sumado por cliente y plataforma, contra lo gastado en Windsor.
 * Sin dependencias del servidor, para poder probarlo.
 *
 * - El cliente es el de la columna "cliente" de la hoja.
 * - Misma regla que el resto de Pulso: si una cuenta tiene presupuesto por campaña, su fila de cuenta se ignora.
 * - El gasto de una campaña va al cliente de su fila. Si no está en la hoja y la cuenta es de un solo cliente, va a ese cliente;
 *   si la cuenta la comparten varios (o no figura), queda en "sin asignar" en vez de repartirse a ojo.
 */
import { budgetKey, normAccountId, normCampaignName } from "./matchKeys";

export type Columna = "meta" | "google" | "otras";

export interface FilaHoja { cliente: string; plataforma: string; cuenta: string; campana: string; presupuesto: number }
export interface GastoCampana { plataforma: string; accountId: string; campaignName: string; spend: number }

export interface Montos { proyectado: number; gastado: number }
export interface CampanaProyectada extends Montos { columna: Columna; nombre: string }
export interface ClienteProyectado extends Montos {
  id: string;
  nombre: string;
  porPlataforma: Record<Columna, Montos>;
  campanas: CampanaProyectada[];
}
export interface Proyectado { clientes: ClienteProyectado[]; sinAsignar: CampanaProyectada[] }

export function columnaDe(plataforma: string): Columna {
  const p = plataforma.toLowerCase();
  if (/meta|facebook|instagram/.test(p)) return "meta";
  if (/google|youtube/.test(p)) return "google";
  return "otras";
}

const idDe = (nombre: string) => nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "") || "sincliente";
const vacio = (): Record<Columna, Montos> => ({ meta: { proyectado: 0, gastado: 0 }, google: { proyectado: 0, gastado: 0 }, otras: { proyectado: 0, gastado: 0 } });

export function armarProyectado(filas: FilaHoja[], gastos: GastoCampana[]): Proyectado {
  const conCampanas = new Set(filas.filter((f) => f.campana).map((f) => normAccountId(f.cuenta)));
  const vigentes = filas.filter((f) => f.campana || !conCampanas.has(normAccountId(f.cuenta)));

  const clientes = new Map<string, ClienteProyectado>();
  const porCampana = new Map<string, { cliente: ClienteProyectado; campana: CampanaProyectada }>();
  const porCuenta = new Map<string, Set<ClienteProyectado>>();

  const sumar = (c: ClienteProyectado, col: Columna, campo: keyof Montos, v: number) => {
    c[campo] += v;
    c.porPlataforma[col][campo] += v;
  };

  for (const f of vigentes) {
    const nombre = f.cliente.trim() || "Sin cliente en la hoja";
    const id = idDe(nombre);
    let c = clientes.get(id);
    if (!c) clientes.set(id, (c = { id, nombre, proyectado: 0, gastado: 0, porPlataforma: vacio(), campanas: [] }));
    const col = columnaDe(f.plataforma);
    const clave = f.campana ? budgetKey(f.cuenta, f.campana) : `${normAccountId(f.cuenta)}:`;
    let hit = porCampana.get(clave);
    if (!hit) {
      const campana = { columna: col, nombre: f.campana || "Cuenta completa (sin campaña en la hoja)", proyectado: 0, gastado: 0 };
      c.campanas.push(campana);
      porCampana.set(clave, (hit = { cliente: c, campana }));
    }
    hit.campana.proyectado += f.presupuesto;
    sumar(hit.cliente, hit.campana.columna, "proyectado", f.presupuesto);
    const cuenta = normAccountId(f.cuenta);
    porCuenta.set(cuenta, (porCuenta.get(cuenta) ?? new Set()).add(c));
  }

  const sinAsignar = new Map<string, CampanaProyectada>();
  for (const g of gastos) {
    if (!(g.spend > 0)) continue;
    const col = columnaDe(g.plataforma);
    const cuenta = normAccountId(g.accountId);
    const exacta = porCampana.get(budgetKey(g.accountId, g.campaignName));
    if (exacta) {
      exacta.campana.gastado += g.spend;
      sumar(exacta.cliente, col, "gastado", g.spend);
      continue;
    }
    const duenos = [...(porCuenta.get(cuenta) ?? [])];
    const clave = `${cuenta}:${normCampaignName(g.campaignName)}`;
    if (duenos.length === 1) {
      const general = porCampana.get(`${cuenta}:`);
      if (general) {
        general.campana.gastado += g.spend;
      } else {
        duenos[0].campanas.push({ columna: col, nombre: g.campaignName, proyectado: 0, gastado: g.spend });
      }
      sumar(duenos[0], col, "gastado", g.spend);
    } else {
      const s = sinAsignar.get(clave) ?? { columna: col, nombre: g.campaignName, proyectado: 0, gastado: 0 };
      s.gastado += g.spend;
      sinAsignar.set(clave, s);
    }
  }

  const porMonto = (a: Montos, b: Montos) => b.proyectado - a.proyectado || b.gastado - a.gastado;
  const lista = [...clientes.values()].sort(porMonto);
  lista.forEach((c) => c.campanas.sort(porMonto));
  return { clientes: lista, sinAsignar: [...sinAsignar.values()].sort(porMonto) };
}

/** Meses que se pueden mirar: los 6 anteriores, el actual y el siguiente ("AAAA-MM"), del más nuevo al más viejo. */
export function mesesElegibles(hoy: string): string[] {
  const [y, m] = hoy.split("-").map(Number);
  return [1, 0, -1, -2, -3, -4, -5, -6].map((d) => new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7));
}

export interface ProyectadoRespuesta extends Proyectado { mes: string; hasta: string | null; warnings?: string[] }
