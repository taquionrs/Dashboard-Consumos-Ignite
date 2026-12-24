/**
 * Aviso de «tu acceso cambió» en la campanita. Se compara el acceso actual con el último que vio este navegador
 * (no hay registro en el servidor, igual que con las novedades vistas). Sin dependencias del navegador, para poder probarlo.
 */
import { type PageKey, type Session } from "./access";
import { detalleDe, SECCIONES } from "./tuAcceso";

export interface CambioAcceso {
  /** AAAA-MM-DD en que este navegador lo detectó. */
  fecha: string;
  sumadas: string[];
  quitadas: string[];
  visto: boolean;
}

export interface MemoriaAcceso {
  pages: PageKey[];
  admin: boolean;
  cambio?: CambioAcceso;
}

/** Cuánto tiempo queda el aviso en el panel. */
const DIAS_VISIBLE = 14;

/** Las pantallas en palabras: la sección entera si están todas; si no, con el detalle (solo pasa en Medios). */
function nombrar(pages: PageKey[], admin: boolean): string[] {
  const secciones = SECCIONES.flatMap((s) => {
    const son = s.pages.filter((k) => pages.includes(k));
    if (son.length === 0) return [];
    return [son.length === s.pages.length ? s.label : `${s.label} (${detalleDe(s.key, son)})`];
  });
  return admin ? [...secciones, "Usuarios"] : secciones;
}

export function leerMemoria(texto: string | null): MemoriaAcceso | null {
  try {
    const m = JSON.parse(texto ?? "");
    return m && Array.isArray(m.pages) && typeof m.admin === "boolean" ? m : null;
  } catch {
    return null;
  }
}

/** Lo que hay que recordar ahora. La primera vez no avisa: no hay con qué comparar. */
export function actualizarMemoria(antes: MemoriaAcceso | null, ahora: Pick<Session, "pages" | "admin">, hoy: string): MemoriaAcceso {
  const actual = { pages: ahora.pages, admin: ahora.admin };
  if (!antes) return actual;
  const sumadas = nombrar(ahora.pages.filter((k) => !antes.pages.includes(k)), ahora.admin && !antes.admin);
  const quitadas = nombrar(antes.pages.filter((k) => !ahora.pages.includes(k)), antes.admin && !ahora.admin);
  if (sumadas.length || quitadas.length) return { ...actual, cambio: { fecha: hoy, sumadas, quitadas, visto: false } };
  const c = antes.cambio;
  const vigente = c && Date.parse(hoy) - Date.parse(c.fecha) <= DIAS_VISIBLE * 86400000;
  return vigente ? { ...actual, cambio: c } : actual;
}
