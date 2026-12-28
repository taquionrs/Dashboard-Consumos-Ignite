/**
 * Menú del encabezado de Pulso a gusto de cada persona: qué enlaces a otras secciones ve y en qué orden.
 *
 * - Sin dependencias del navegador a la vista: lo importan el encabezado, la pantalla /configuracion y las pruebas.
 * - Es una preferencia de ESTE navegador (localStorage), no del equipo. Si el navegador no deja guardar, vale hasta cerrar la pestaña.
 * - Lo que se oculta no se borra: la pantalla sigue existiendo y se abre con su dirección. Los permisos no cambian: la lista
 *   solo ofrece lo que la persona ya puede abrir (ver lib/access.ts).
 * - "Configuración" no está en la lista a propósito: siempre se ve, para no poder quedarte sin cómo volver a mostrar lo oculto.
 */
import { CORTES_PATH, CUENTAS_PATH, EQUIVALENCIAS_PATH, MEDIOS_PAGES, PAGES, PROYECTADO_PATH, USERS_PATH, veProyectado, type Session } from "./access";

export const CONFIGURACION_PATH = "/configuracion";
export const CLAVE_ORDEN = "pulso_menu_orden";
export const CLAVE_OCULTAS = "pulso_menu_ocultas";
/** Evento del navegador que avisa al encabezado que la preferencia cambió (el evento "storage" solo llega a OTRAS pestañas). */
export const EVENTO_MENU = "pulso-menu-cambio";

export type MenuKey = "finanzas" | "medios" | "cuentas" | "cortes" | "proyectado" | "equivalencias" | "web" | "usuarios";

export interface OpcionMenu {
  key: MenuKey;
  /** Texto del enlace en el encabezado. */
  enlace: string;
  /** Nombre en la pantalla de configuración. */
  label: string;
  detalle: string;
  href: string;
}

export interface PreferenciaMenu {
  orden: string[];
  ocultas: string[];
}

/** Opciones que la sesión puede abrir, en el orden de siempre. */
export function opcionesDe(session: Pick<Session, "pages" | "admin">): OpcionMenu[] {
  const res: OpcionMenu[] = [];
  const finanzas = session.pages.includes("finanzas");
  if (finanzas) res.push({ key: "finanzas", enlace: "Ver perfil Finanzas →", label: "Finanzas", detalle: "Gasto del cliente y presupuesto", href: "/" });
  const medios = PAGES.find((p) => MEDIOS_PAGES.includes(p.key) && session.pages.includes(p.key));
  if (medios) res.push({ key: "medios", enlace: "Ver perfil Medios →", label: "Medios", detalle: "Campañas, anuncios, comparación de plataformas y alertas", href: medios.path });
  if (session.pages.includes("cuentas")) res.push({ key: "cuentas", enlace: "Cuentas", label: "Cuentas", detalle: "Gasto por marca y ocasión contra el presupuesto del año", href: CUENTAS_PATH });
  if (veProyectado(session)) res.push({ key: "proyectado", enlace: "Proyectado", label: "Proyectado del mes", detalle: "Presupuesto por cliente en Meta y Google contra lo gastado", href: PROYECTADO_PATH });
  if (finanzas) {
    res.push({ key: "cortes", enlace: "Cortes", label: "Cortes", detalle: "Foto congelada de un período de finanzas", href: CORTES_PATH });
    res.push({ key: "equivalencias", enlace: "Equivalencias", label: "Equivalencias", detalle: "A qué cliente de Superlum corresponde cada cuenta publicitaria", href: EQUIVALENCIAS_PATH });
  }
  if (session.pages.includes("web")) res.push({ key: "web", enlace: "Web", label: "Web", detalle: "Origen del tráfico, embudo, eventos, tests A/B y links", href: "/web/origen" });
  if (session.admin) res.push({ key: "usuarios", enlace: "Usuarios", label: "Usuarios", detalle: "Quién entra a Pulso y a qué páginas", href: USERS_PATH });
  return res;
}

/** Perfiles que van en el desplegable «Perfiles» del encabezado, en este orden (no en la lista de enlaces). */
export const PERFILES_ORDEN: MenuKey[] = ["medios", "cuentas", "web", "finanzas"];
const NOMBRE_PERFIL: Record<string, string> = { medios: "Medios/Ignite", cuentas: "Cuentas", web: "Web", finanzas: "Finanzas" };
export const esPerfil = (key: string) => PERFILES_ORDEN.includes(key as MenuKey);

/** Los perfiles que la sesión puede abrir, en el orden del desplegable, con su nombre. */
export function perfilesDe(session: Pick<Session, "pages" | "admin">): (OpcionMenu & { perfil: string })[] {
  const opciones = opcionesDe(session);
  return PERFILES_ORDEN.flatMap((k) => {
    const o = opciones.find((x) => x.key === k);
    return o ? [{ ...o, perfil: NOMBRE_PERFIL[k] }] : [];
  });
}

/** Orden completo: primero lo que la persona ordenó y después, en su lugar de siempre, lo que no figura. Sin repetidos ni claves viejas. */
export function ordenarClaves(claves: string[], guardado: string[] | null | undefined): string[] {
  const vistos = new Set<string>();
  const res: string[] = [];
  for (const k of guardado ?? []) if (claves.includes(k) && !vistos.has(k)) { vistos.add(k); res.push(k); }
  for (const k of claves) if (!vistos.has(k)) res.push(k);
  return res;
}

/** Sube o baja una opción un lugar. */
export function moverClave(orden: string[], clave: string, dir: "arriba" | "abajo"): string[] {
  const i = orden.indexOf(clave);
  const j = dir === "arriba" ? i - 1 : dir === "abajo" ? i + 1 : -1;
  if (i < 0 || j < 0 || j >= orden.length) return orden;
  const r = [...orden];
  [r[i], r[j]] = [r[j], r[i]];
  return r;
}

/** Preferencia completa para las opciones de esta persona: orden con todas y ocultas sin claves que ya no existen. */
export function menuNormalizado(opciones: OpcionMenu[], pref: PreferenciaMenu | null | undefined): PreferenciaMenu {
  const claves = opciones.map((o) => o.key as string);
  return { orden: ordenarClaves(claves, pref?.orden), ocultas: (pref?.ocultas ?? []).filter((k) => claves.includes(k)) };
}

/** Opciones que van al encabezado: en el orden elegido y sin las apagadas. */
export function opcionesDelMenu(opciones: OpcionMenu[], pref: PreferenciaMenu | null | undefined): OpcionMenu[] {
  const n = menuNormalizado(opciones, pref);
  return n.orden.filter((k) => !n.ocultas.includes(k)).map((k) => opciones.find((o) => o.key === k)!);
}

export function menuIgual(a: PreferenciaMenu, b: PreferenciaMenu): boolean {
  return JSON.stringify(a.orden) === JSON.stringify(b.orden) && JSON.stringify([...a.ocultas].sort()) === JSON.stringify([...b.ocultas].sort());
}

// --- almacenamiento (solo en el navegador) ---

interface Almacen {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
let memoria: PreferenciaMenu | null = null;

function leerLista(almacen: Almacen, clave: string): string[] | null {
  try {
    const v = JSON.parse(almacen.getItem(clave) || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return null;
  }
}

/** Lee la preferencia guardada. Si el navegador no deja leer (o los datos están rotos) usa lo último guardado en esta sesión. */
export function leerPreferencia(almacen?: Almacen): PreferenciaMenu {
  const vacio = { orden: [], ocultas: [] };
  let a: Almacen | undefined = almacen;
  if (!a) {
    try { a = typeof window !== "undefined" ? window.localStorage : undefined; } catch { a = undefined; }
  }
  const orden = a ? leerLista(a, CLAVE_ORDEN) : null;
  const ocultas = a ? leerLista(a, CLAVE_OCULTAS) : null;
  if (orden === null || ocultas === null) return memoria ? { orden: [...memoria.orden], ocultas: [...memoria.ocultas] } : vacio;
  return { orden, ocultas };
}

/** Guarda la preferencia y avisa al encabezado. Devuelve false si el navegador no dejó guardar (entonces vale solo en esta sesión). */
export function guardarPreferencia(pref: PreferenciaMenu, almacen?: Almacen): boolean {
  memoria = { orden: [...pref.orden], ocultas: [...pref.ocultas] };
  let ok = false;
  try {
    const a = almacen ?? window.localStorage;
    a.setItem(CLAVE_ORDEN, JSON.stringify(pref.orden));
    a.setItem(CLAVE_OCULTAS, JSON.stringify(pref.ocultas));
    ok = true;
  } catch {
    ok = false;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_MENU));
  return ok;
}
