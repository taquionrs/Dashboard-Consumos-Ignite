/**
 * Quién entra a Pulso y qué secciones ve cuando los accesos se administran desde Taquion Gluon (la base central «equipo»).
 *
 * Acá están solo las reglas, sin base ni red, para poder probarlas solas (tests/accesos.test.ts). Lo que rodea a las reglas:
 *   lib/accesoPuente.ts   lee Upstash y le pregunta a la central (corre también en Edge: lo usa middleware.ts)
 *   lib/equipo.ts          habla con la base (solo runtime Node)
 *
 * El contrato es docs/contrato.md del repo base-equipo, secciones 4.3 (acceso_a) y 4.5 (sembrar_accesos).
 */
import { PAGE_KEYS, type Access, type PageKey } from "./access";

/** La clave de Pulso en equipo.plataformas. */
export const PLATAFORMA = "pulso";

/** El nivel que en la central quiere decir «ve todas las secciones». Los demás niveles son las secciones (PAGE_KEYS), una por una. */
export const NIVEL_ADMIN = "admin";

// ---------------------------------------------------------------------------
// Lo que dice la central
// ---------------------------------------------------------------------------

/** Lo que contesta equipo.acceso_a('pulso', mail): siempre una fila. */
export interface AccesoCentral {
  /** `plataformas.integrada`. Con false la central todavía no manda: decide la lista de Pulso. */
  central: boolean;
  permitido: boolean;
  /** El primero de `niveles`; nulo si no está permitido. */
  nivel: string | null;
  niveles: string[];
  /** El nombre de la persona, si la central la conoce. */
  nombre: string | null;
}

/**
 * La fila de acceso_a, revisada. Si no trae lo que dice el contrato devuelve null: una respuesta que no se entiende vale lo mismo que
 * una central que no responde, nunca un «sí».
 */
export function leerAcceso(fila: unknown): AccesoCentral | null {
  const f = fila as Record<string, unknown> | null | undefined;
  if (!f || typeof f !== "object" || typeof f.central !== "boolean" || typeof f.permitido !== "boolean") return null;
  return {
    central: f.central,
    permitido: f.permitido,
    nivel: typeof f.nivel === "string" ? f.nivel : null,
    niveles: Array.isArray(f.niveles) ? f.niveles.filter((n): n is string => typeof n === "string") : [],
    nombre: typeof f.nombre === "string" && f.nombre.trim() ? f.nombre.trim() : null,
  };
}

/**
 * Niveles de la central → secciones de Pulso. `admin` son todas. Un nivel que Pulso no conoce no da nada: mejor afuera que adentro
 * con un permiso supuesto. null = ningún nivel sirve acá.
 */
export function accesoDeNiveles(niveles: string[]): Access | null {
  const admin = niveles.includes(NIVEL_ADMIN);
  const pages = admin ? [...PAGE_KEYS] : PAGE_KEYS.filter((k) => niveles.includes(k));
  return admin || pages.length > 0 ? { pages, admin } : null;
}

// ---------------------------------------------------------------------------
// Lo que Pulso le manda a la central (la siembra)
// ---------------------------------------------------------------------------

/** Permisos de la lista de Pulso → niveles de la central: cada sección es un nivel, y `admin` si administra. */
export function nivelesDe(access: Access): string[] {
  return [...PAGE_KEYS.filter((k) => access.pages.includes(k)), ...(access.admin ? [NIVEL_ADMIN] : [])];
}

/** Un renglón de lo que espera equipo.sembrar_accesos. */
export type AccesoSembrado = { mail: string; niveles: string[] };

/**
 * La lista de Pulso como la espera equipo.sembrar_accesos: `[{ mail, niveles }]`, un renglón por mail.
 *
 * Van también los administradores fijos (ADMIN_EMAILS), con todo: hoy entran y ven todo, y la lista que se revisa en Gluon antes de
 * pasar el control tiene que mostrar a todos los que entran. Así, además, el día que ADMIN_EMAILS se achique a Tecnología nadie queda
 * afuera por no figurar en la central. Quien no tiene mail o no tiene ningún nivel no viaja.
 */
export function listaParaSembrar(usuarios: { email: string; pages: PageKey[]; admin: boolean }[], fijos: string[] = []): AccesoSembrado[] {
  const porMail = new Map<string, Set<string>>();
  const sumar = (email: unknown, access: Access) => {
    const mail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const niveles = nivelesDe(access);
    if (!mail || niveles.length === 0) return;
    const juntos = porMail.get(mail) ?? new Set<string>();
    for (const n of niveles) juntos.add(n);
    porMail.set(mail, juntos);
  };
  for (const u of usuarios) sumar(u.email, { pages: Array.isArray(u.pages) ? u.pages : [], admin: u.admin === true });
  for (const f of fijos) sumar(f, { pages: PAGE_KEYS, admin: true });
  // Siempre en el mismo orden (el de las secciones y `admin` al final), venga de donde venga cada nivel.
  const orden = [...PAGE_KEYS, NIVEL_ADMIN];
  return [...porMail].map(([mail, juntos]) => ({ mail, niveles: orden.filter((n) => juntos.has(n)) }));
}

/** Qué hay que hacer después de preguntar: dejar la marca si la central ya manda, o mandarle la lista de Pulso si todavía no. */
export function efectosDe(respuesta: AccesoCentral | null): { anotar: boolean; sembrar: boolean } {
  return { anotar: respuesta?.central === true, sembrar: respuesta?.central === false };
}

// ---------------------------------------------------------------------------
// La decisión
// ---------------------------------------------------------------------------

/** Por qué no entra: no tiene acceso, o no se pudo preguntar y no corresponde decidir con la lista vieja. */
export type Negado = "sin-acceso" | "sin-verificar";

export interface Situacion {
  /** Está cargada EQUIPO_DATABASE_URL. Sin ella todo lo demás de la central se ignora. */
  configurada: boolean;
  /** El mail figura en ADMIN_EMAILS: el acceso de emergencia de Tecnología. */
  emergencia: boolean;
  /** Lo que contestó la central recién (o hace menos de un minuto); null si no respondió. */
  central: AccesoCentral | null;
  /** Con la central caída: lo último que contestó sobre esta persona, si es de hace pocos minutos y su sesión ya existía entonces. */
  ultima: AccesoCentral | null;
  /** La marca que queda en Upstash desde la primera vez que la central dijo `central = true`. */
  centralizado: boolean;
  /** Lo que dice la lista de Pulso (el registro de lib/users.ts), o null si la persona no figura. */
  local: Access | null;
}

export type Decision =
  | ({ entra: true; /** Quién decidió. */ manda: "emergencia" | "local" | "central" } & Access)
  | { entra: false; /** De quién es el «no»: de eso depende a quién se manda a pedir el acceso. */ manda: "local" | "central"; motivo: Negado };

/**
 * La decisión de entrada, la misma en cada pedido y en la vuelta del login.
 *
 * | Situación                                                                  | Qué pasa                                                            |
 * |----------------------------------------------------------------------------|---------------------------------------------------------------------|
 * | El mail está en ADMIN_EMAILS                                               | Entra y ve todo, responda o no la central (acceso de emergencia)    |
 * | Sin EQUIPO_DATABASE_URL                                                    | Decide la lista de Pulso, como siempre                              |
 * | La central responde `central = false`                                      | Decide la lista de Pulso, y se le siembra esa lista                 |
 * | La central responde `central = true` y `permitido`                         | Entra con las secciones de `niveles` (`admin` = todas); queda la marca |
 * | La central responde `central = true` y no permite (o ningún nivel conocido) | No entra, aunque figure en la lista de Pulso; queda la marca        |
 * | No responde y nunca mandó (sin marca)                                      | Decide la lista de Pulso                                            |
 * | No responde, ya mandó, y hay una última respuesta de hace minutos          | Vale esa respuesta (solo para una sesión que ya existía)            |
 * | No responde, ya mandó, y no hay última respuesta                           | No entra: «No pudimos verificar tu acceso. Probá en unos minutos.»  |
 *
 * Con la central caída después de centralizar nunca se vuelve a la lista de Pulso: desde que manda la central nadie la mantiene, y
 * daría accesos que quizá ya se quitaron. La restricción por dominio (ALLOWED_EMAIL_DOMAINS) no aparece acá porque vive en la vuelta
 * del login: ahí, mientras decide la lista de Pulso sigue valiendo, y cuando manda la central deja de aplicar (ver ingresoDeAfuera en
 * lib/accesoPuente.ts).
 */
export function decidirAcceso(s: Situacion): Decision {
  // No depende de la central ni de Upstash: una caída no puede dejar a Pulso sin nadie que pueda entrar a mirar qué pasa.
  if (s.emergencia) return { entra: true, manda: "emergencia", pages: [...PAGE_KEYS], admin: true };

  const central = s.configurada ? s.central : null;
  // Una última respuesta solo sirve si era de la central mandando: una de antes de centralizar no decide nada.
  const respuesta = central ?? (s.configurada && s.ultima?.central ? s.ultima : null);

  if (respuesta?.central) {
    const acceso = respuesta.permitido ? accesoDeNiveles(respuesta.niveles) : null;
    return acceso ? { entra: true, manda: "central", ...acceso } : { entra: false, manda: "central", motivo: "sin-acceso" };
  }

  if (s.configurada && !central && s.centralizado) return { entra: false, manda: "central", motivo: "sin-verificar" };

  return s.local ? { entra: true, manda: "local", pages: s.local.pages, admin: s.local.admin } : { entra: false, manda: "local", motivo: "sin-acceso" };
}

// ---------------------------------------------------------------------------
// Lo que lee la persona
// ---------------------------------------------------------------------------

export const MENSAJE_SIN_VERIFICAR = "No pudimos verificar tu acceso. Probá en unos minutos.";

/** El aviso de /usuarios y de la API de usuarios cuando la lista de Pulso dejó de decidir. */
export const ADMINISTRADO_EN_GLUON = "Los accesos a Pulso se administran desde Taquion Gluon";

/** A quién pedirle el acceso: depende de quién lo administra hoy. */
export function mensajeSinAcceso(email: string, manda: "local" | "central"): string {
  return manda === "central"
    ? `La cuenta ${email} no tiene acceso a Pulso. Pedíselo a quien lidera Ignite o a Tecnología: los accesos se administran desde Taquion Gluon.`
    : `La cuenta ${email} no tiene acceso a Pulso. Pedile el alta a un administrador.`;
}
