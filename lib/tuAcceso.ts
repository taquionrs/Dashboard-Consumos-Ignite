/**
 * «Tu acceso»: qué nivel tiene la persona y qué puede ver, en palabras. Sale de los mismos permisos que aplica el middleware
 * (lib/access.ts); no cambia ninguno. Sin dependencias del navegador, para poder probarlo.
 */
import { MEDIOS_PAGES, PAGES, PROFILES, veVistaGeneral, type PageKey, type Session } from "./access";

export interface ResumenAcceso {
  nivel: string;
  explica: string;
  /** Lo que puede abrir, incluidas las pantallas que no se habilitan una por una. */
  incluye: Item[];
  /** Secciones que no tiene: son las que se pueden pedir. */
  faltan: Item[];
}

export interface Item {
  key: string;
  label: string;
  /** Qué trae la sección, en una frase. */
  detalle?: string;
}

const MEDIOS_NOMBRE: Record<string, string> = { campanas: "Campañas", anuncios: "Anuncios", comparacion: "Comparación de plataformas", alertas: "Alertas" };
/** Secciones como se le muestran a la persona: las cuatro pantallas de Medios son una sola. */
export const SECCIONES: { key: string; label: string; pages: PageKey[] }[] = [
  { key: "finanzas", label: "Finanzas", pages: ["finanzas"] },
  { key: "cuentas", label: "Cuentas", pages: ["cuentas"] },
  { key: "medios", label: "Medios", pages: MEDIOS_PAGES },
  { key: "web", label: "Web", pages: ["web"] },
];

const enLista = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}` : (n[0] ?? ""));

/** Las pantallas de Medios nombradas en una frase. */
export const detalleDeMedios = (pages: PageKey[]) => enLista(pages.map((k) => MEDIOS_NOMBRE[k]));

/** Qué trae cada sección que va de una sola pieza (Medios depende de las pantallas habilitadas). */
const CONTENIDO: Record<string, string> = {
  finanzas: "Gasto contra presupuesto, Cortes y Equivalencias",
  cuentas: "Marcas y ocasiones, presupuesto del año, creatividades, orgánico y links para clientes",
  web: "Resumen, Origen del tráfico, Embudo, Eventos en vivo, GA4 y Clarity, Generador de links y Tests A/B",
};

/** El detalle de una sección según las pantallas que entran. */
export const detalleDe = (key: string, pages: PageKey[]) => (key === "medios" ? detalleDeMedios(pages) : CONTENIDO[key]);

/** Las secciones con las pantallas que cumplen la condición; las que quedan sin ninguna no aparecen. */
function agrupar(cumple: (k: PageKey) => boolean): Item[] {
  return SECCIONES.flatMap((s) => {
    const pages = s.pages.filter(cumple);
    if (pages.length === 0) return [];
    return [{ key: s.key, label: s.label, detalle: detalleDe(s.key, pages) }];
  });
}

const mismas = (a: PageKey[], b: PageKey[]) => a.length === b.length && b.every((k) => a.includes(k));

function nivelDe(pages: PageKey[], admin: boolean): string {
  if (admin) return "Administrador";
  if (pages.length === PAGES.length) return "Acceso completo";
  const perfil = PROFILES.find((p) => mismas(pages, p.pages));
  if (perfil) return perfil.label;
  if (pages.length === 1) return PAGES.find((p) => p.key === pages[0])!.label;
  const enteros = PROFILES.filter((p) => p.pages.every((k) => pages.includes(k)));
  const cubiertas = new Set(enteros.flatMap((p) => p.pages));
  return enteros.length > 1 && cubiertas.size === pages.length ? "Varios perfiles" : "Acceso personalizado";
}

export function resumenAcceso(session: Pick<Session, "pages" | "admin">): ResumenAcceso {
  const tiene = PAGES.filter((p) => session.pages.includes(p.key));
  const faltan = agrupar((k) => !session.pages.includes(k));
  const mias = agrupar((k) => session.pages.includes(k));
  const incluye: Item[] = [
    ...(veVistaGeneral(session) ? [{ key: "vista-general", label: "Vista general" }] : []),
    ...mias,
    ...(session.admin ? [{ key: "usuarios", label: "Usuarios" }] : []),
    { key: "biblioteca", label: "Biblioteca" },
  ];
  const explica = session.admin
    ? "Además de tus secciones, das de alta, cambiás y quitás usuarios."
    : faltan.length === 0
      ? "Ves todas las secciones de Pulso."
      : `Ves ${mias.length} de ${SECCIONES.length} secciones.`;
  return { nivel: nivelDe(tiene.map((p) => p.key), session.admin), explica, incluye, faltan };
}

/** Mensaje listo para mandarle a quien administra. Pulso no lo envía: la persona lo copia. */
export function textoPedido(email: string, secciones: string[]): string {
  const que = secciones.length ? secciones.join(", ") : "más secciones";
  return `Hola, necesito acceso en Pulso a: ${que}. Mi cuenta es ${email}. ¡Gracias!`;
}

/** Nombre de lo que la persona quiso abrir sin permiso (llega en ?sin_acceso=). Un valor desconocido no se muestra. */
export function nombreSinAcceso(valor: string | null): string | null {
  if (valor === "admin") return "Usuarios";
  if (valor === "vista-general") return "Vista general";
  return PAGES.find((p) => p.key === valor)?.label ?? null;
}
