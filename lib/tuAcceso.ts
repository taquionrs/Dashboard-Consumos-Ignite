/**
 * «Tu acceso»: qué nivel tiene la persona y qué puede ver, en palabras. Sale de los mismos permisos que aplica el middleware
 * (lib/access.ts); no cambia ninguno. Sin dependencias del navegador, para poder probarlo.
 */
import { PAGES, PROFILES, veVistaGeneral, type PageKey, type Session } from "./access";

export interface ResumenAcceso {
  nivel: string;
  explica: string;
  /** Lo que puede abrir, incluidas las pantallas que no se habilitan una por una. */
  incluye: string[];
  /** Secciones que no tiene: son las que se pueden pedir. */
  faltan: { key: PageKey; label: string }[];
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
  const faltan = PAGES.filter((p) => !session.pages.includes(p.key)).map((p) => ({ key: p.key, label: p.label }));
  const incluye = [
    ...(veVistaGeneral(session) ? ["Vista general"] : []),
    ...tiene.map((p) => p.label),
    ...(session.pages.includes("finanzas") ? ["Cortes y Equivalencias"] : []),
    ...(session.admin ? ["Usuarios"] : []),
    "Biblioteca",
  ];
  const explica = session.admin
    ? "Además de tus secciones, das de alta, cambiás y quitás usuarios."
    : faltan.length === 0
      ? "Ves todas las secciones de Pulso."
      : `Ves ${tiene.length} de ${PAGES.length} secciones.`;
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
