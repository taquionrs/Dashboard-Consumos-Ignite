import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { INTERNAL_ACCESS_PATH, type Access } from "./access";
import { decidirAcceso, efectosDe, leerAcceso, type AccesoCentral, type Decision, type Negado, type Situacion } from "./accesoCore";
import { fixedAdmins, normalizeEmail } from "./auth";
import { readStoreConfig, redisPipeline, type Cmd } from "./redis";
import { accessOf, resolveAccess, userCmd, USERS_NOT_CONFIGURED, UsersError } from "./users";

/**
 * El puente entre Pulso y la base central «equipo» (la que se administra desde Taquion Gluon): junta lo que hace falta para decidir si
 * una cuenta entra (lib/accesoCore.ts → decidirAcceso) sin ir a la base en cada pedido.
 *
 * Corre también en el runtime Edge (middleware.ts), así que acá no se importa nada de Node ni lib/equipo.ts. El middleware no puede
 * abrir una conexión de Postgres: mira primero lo guardado en Upstash y, si no alcanza, le pregunta a la ruta interna
 * (app/api/interno/acceso), que corre en Node y es la que habla con la base.
 *
 * Sin EQUIPO_DATABASE_URL nada de esto se usa: decide el registro de usuarios de Pulso (lib/users.ts), como siempre.
 *
 * En Upstash, junto al registro de usuarios:
 *   pulso:equipo:acceso:<mail>   lo último que la central dijo de esa cuenta: { r, at }. Vale FRESCA_MS sin volver a preguntar y,
 *                                con la central caída, GRACIA_MS para una sesión que ya existía. Se borra sola a los GRACIA_MS.
 *   pulso:equipo:centralizado    la marca: la central ya dijo alguna vez `central = true`. No vence y el código nunca la borra.
 *   pulso:equipo:caida           la central no contestó hace instantes: por CAIDA_S nadie vuelve a esperarla.
 *   pulso:equipo:siembra         el turno de la siembra: una por hora.
 *   pulso:equipo:sembrado        la última siembra que salió bien: { at, agregados }. Solo para mostrarla en /usuarios.
 */

/** Está cargada la conexión a la base «equipo». Solo se mira si existe: el valor lo usa únicamente lib/equipo.ts. */
export const equipoConfigurada = () => Boolean(process.env.EQUIPO_DATABASE_URL?.trim());

/** Cuánto vale una respuesta de la central sin volver a preguntar: lo que tarda en regir en Pulso un cambio hecho en Gluon. */
export const FRESCA_MS = 60 * 1000;
/** Con la central caída, cuánto se le respeta a una sesión la última respuesta que tuvo. Pasado eso, espera. */
export const GRACIA_MS = 10 * 60 * 1000;
/**
 * Después de un intento sin respuesta, cuánto se espera antes de volver a probar. Sin esto, con la central caída cada pedido de cada
 * persona se quedaría esperándola varios segundos.
 */
export const CAIDA_S = 20;
/** La siembra viaja como mucho una vez por hora; si falla, se reintenta a los cinco minutos. */
export const SIEMBRA_S = 60 * 60;
const SIEMBRA_REINTENTO_S = 5 * 60;
/**
 * Lo que el middleware espera a la ruta interna. Más que la espera de la base (lib/equipo.ts) porque incluye el arranque en frío de
 * la función y, una vez por hora, la siembra.
 */
const ESPERA_RUTA_MS = 8000;

const K = {
  acceso: (email: string) => `pulso:equipo:acceso:${email}`,
  centralizado: "pulso:equipo:centralizado",
  caida: "pulso:equipo:caida",
  siembra: "pulso:equipo:siembra",
  sembrado: "pulso:equipo:sembrado",
};

function pipeline(cmds: Cmd[]) {
  const cfg = readStoreConfig();
  // La marca y lo guardado viven en Upstash: sin él no hay cómo saber si la central ya manda, y no se adivina.
  if (!cfg) throw new UsersError(503, USERS_NOT_CONFIGURED);
  return redisPipeline(cfg, cmds, "registro de accesos");
}

// ---------------------------------------------------------------------------
// Lo guardado en Upstash
// ---------------------------------------------------------------------------

interface Entrada {
  r: AccesoCentral;
  /** Cuándo contestó la central (ms). */
  at: number;
}

function leerEntrada(raw: unknown): Entrada | null {
  if (typeof raw !== "string") return null;
  try {
    const e = JSON.parse(raw);
    const r = leerAcceso(e?.r);
    return r && typeof e.at === "number" ? { r, at: e.at } : null;
  } catch {
    return null;
  }
}

interface Estado {
  local: Access | null;
  entrada: Entrada | null;
  centralizado: boolean;
  caida: boolean;
}

/** Todo lo que necesita la decisión, en un solo pedido a Upstash. */
async function leerEstado(email: string): Promise<Estado> {
  const [local, entrada, marca, caida] = await pipeline([userCmd(email), ["GET", K.acceso(email)], ["GET", K.centralizado], ["GET", K.caida]]);
  return { local: accessOf(local), entrada: leerEntrada(entrada), centralizado: typeof marca === "string" && marca !== "", caida: caida != null };
}

/** Deja la respuesta de la central para los próximos pedidos y, si ya manda, la marca. La llama quien habló con la base (lib/equipo.ts). */
export async function guardarRespuesta(rawEmail: string, r: AccesoCentral): Promise<void> {
  const ahora = Date.now();
  const cmds: Cmd[] = [
    ["SET", K.acceso(normalizeEmail(rawEmail)), JSON.stringify({ r, at: ahora }), "PX", GRACIA_MS],
    // Contestó: que nadie más espere el resto del freno.
    ["DEL", K.caida],
  ];
  // NX: la marca guarda desde cuándo manda la central, no la última vez que lo dijo.
  if (efectosDe(r).anotar) cmds.push(["SET", K.centralizado, new Date(ahora).toISOString(), "NX"]);
  await pipeline(cmds);
}

/** La central no contestó: por un rato nadie vuelve a esperarla. La anota solo quien habló con la base (lib/equipo.ts). */
export async function anotarCaida(): Promise<void> {
  await pipeline([["SET", K.caida, new Date().toISOString(), "EX", CAIDA_S]]);
}

/** true si a este pedido le toca sembrar: nadie lo hizo en la última hora. */
export async function tomarTurnoDeSiembra(): Promise<boolean> {
  const [ok] = await pipeline([["SET", K.siembra, new Date().toISOString(), "NX", "EX", SIEMBRA_S]]);
  return ok === "OK";
}

/** La siembra falló: se suelta el turno antes de la hora para reintentar pronto, pero no en cada pedido. */
export async function posponerSiembra(): Promise<void> {
  await pipeline([["SET", K.siembra, "reintentar", "EX", SIEMBRA_REINTENTO_S]]);
}

export interface Siembra {
  /** Cuándo llegó la lista de Pulso a la central (ISO). */
  at: string;
  /** Cuántos accesos agregó la central esa vez: los que le faltaban. */
  agregados: number;
}

export async function anotarSiembra(agregados: number): Promise<void> {
  const siembra: Siembra = { at: new Date().toISOString(), agregados };
  await pipeline([["SET", K.sembrado, JSON.stringify(siembra)]]);
}

/** La última vez que la lista de Pulso llegó bien a la central, o null si todavía no llegó. */
export async function ultimaSiembra(): Promise<Siembra | null> {
  const [raw] = await pipeline([["GET", K.sembrado]]);
  if (typeof raw !== "string") return null;
  try {
    const s = JSON.parse(raw);
    return typeof s?.at === "string" && typeof s.agregados === "number" ? { at: s.at, agregados: s.agregados } : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// La firma del pedido interno
// ---------------------------------------------------------------------------

export const CABECERA_INTERNA = "x-pulso-interno";
const PARA_PEDIDO = "pulso:interno:acceso:pedido";
const PARA_RESPUESTA = "pulso:interno:acceso:respuesta";
/** El pedido y su respuesta viajan en el mismo instante: medio minuto alcanza y sobra. */
const VIGENCIA_S = 30;

/**
 * La clave con la que el middleware firma su pregunta y la ruta su respuesta. Sale de SESSION_SECRET, el secreto de servidor que ya
 * existe (sin él el middleware no deja pasar a nadie), pero no es SESSION_SECRET: con la misma clave, un pedido interno serviría de
 * cookie de sesión. null si el secreto no está.
 */
async function claveInterna(): Promise<Uint8Array | null> {
  const secreto = process.env.SESSION_SECRET ?? "";
  if (secreto.length < 32) return null;
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", base, enc.encode("pulso/interno/acceso/v1")));
}

function firmar(clave: Uint8Array, para: string, id: string, contenido: JWTPayload): Promise<string> {
  return new SignJWT(contenido)
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(para)
    .setJti(id)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + VIGENCIA_S)
    .sign(clave);
}

async function verificar(clave: Uint8Array, para: string, token: unknown): Promise<JWTPayload | null> {
  if (typeof token !== "string" || !token) return null;
  try {
    return (await jwtVerify(token, clave, { algorithms: ["HS256"], audience: para, clockTolerance: 5 })).payload;
  } catch {
    return null;
  }
}

export interface Pedido {
  mail: string;
  /** Único por pedido: la respuesta lo repite, así una respuesta vieja o de otra cuenta no sirve. */
  id: string;
}

/** null si falta el secreto de servidor: entonces no se pregunta. */
export async function firmarPedido(rawMail: string): Promise<{ token: string; pedido: Pedido } | null> {
  const clave = await claveInterna();
  if (!clave) return null;
  const pedido = { mail: normalizeEmail(rawMail), id: crypto.randomUUID() };
  return { pedido, token: await firmar(clave, PARA_PEDIDO, pedido.id, { mail: pedido.mail }) };
}

/** El pedido, si la firma es del middleware de este mismo Pulso y no venció; si no, null. */
export async function leerPedido(token: unknown): Promise<Pedido | null> {
  const clave = await claveInterna();
  const p = clave && (await verificar(clave, PARA_PEDIDO, token));
  if (!p || typeof p.mail !== "string" || !p.mail || p.mail !== normalizeEmail(p.mail) || typeof p.jti !== "string") return null;
  return { mail: p.mail, id: p.jti };
}

export async function firmarRespuesta(pedido: Pedido, r: AccesoCentral | null): Promise<string | null> {
  const clave = await claveInterna();
  return clave ? firmar(clave, PARA_RESPUESTA, pedido.id, { mail: pedido.mail, r }) : null;
}

/** `{ r }` si la respuesta es de la ruta de este mismo Pulso y contesta ese pedido; null si no se puede confiar en ella. */
export async function leerRespuesta(token: unknown, pedido: Pedido): Promise<{ r: AccesoCentral | null } | null> {
  const clave = await claveInterna();
  const p = clave && (await verificar(clave, PARA_RESPUESTA, token));
  if (!p || p.jti !== pedido.id || p.mail !== pedido.mail) return null;
  if (p.r === null) return { r: null };
  const r = leerAcceso(p.r);
  return r ? { r } : null;
}

// ---------------------------------------------------------------------------
// Preguntarle a la central
// ---------------------------------------------------------------------------

/** Lo que la central dice de un mail, o null si no respondió. Quien pregunta también deja guardada la respuesta (o la caída). */
export type Preguntar = (mail: string) => Promise<AccesoCentral | null>;

// La ruta interna no contestó (ella, no la base: eso lo anota la ruta en Upstash). Se recuerda en la memoria de esta instancia y no en
// Upstash, que comparten todos los despliegues: una vista previa que no llega a su propia ruta no tiene que frenar a producción.
let rutaCaidaHasta = 0;

/**
 * Cómo pregunta el middleware: por la ruta interna de este mismo Pulso (`origin` es el del pedido que está atendiendo). La respuesta
 * viene firmada: si `origin` llevara a otro lado, lo que conteste no vale.
 */
export function porLaRuta(origin: string): Preguntar {
  return async (mail) => {
    if (Date.now() < rutaCaidaHasta) return null;
    const firmado = await firmarPedido(mail);
    if (!firmado) return null;
    try {
      const res = await fetch(origin + INTERNAL_ACCESS_PATH, {
        method: "POST",
        headers: { [CABECERA_INTERNA]: firmado.token },
        cache: "no-store",
        // Una redirección no es la ruta: no se la sigue con la firma a cuestas.
        redirect: "manual",
        signal: AbortSignal.timeout(ESPERA_RUTA_MS),
      });
      const cuerpo = res.ok ? await res.json().catch(() => null) : null;
      const leida = await leerRespuesta(cuerpo?.respuesta, firmado.pedido);
      // Si la ruta contestó, ya dejó guardada en Upstash la respuesta de la central (o que no respondió).
      if (leida) return leida.r;
    } catch {
      // Sigue abajo: la ruta no contestó.
    }
    rutaCaidaHasta = Date.now() + CAIDA_S * 1000;
    return null;
  };
}

// ---------------------------------------------------------------------------
// La situación y la decisión
// ---------------------------------------------------------------------------

export interface Opciones {
  preguntar: Preguntar;
  /**
   * Desde cuándo existe la sesión (ms). Con la central caída, la última respuesta guardada solo vale para una sesión que ya existía
   * cuando la central la dio; un ingreso nuevo no la manda y espera (contrato, 4.3).
   */
  sesionDesde?: number;
}

/** Junta lo que necesita decidirAcceso. Sin EQUIPO_DATABASE_URL es exactamente lo de siempre: el registro de usuarios y nada más. */
export async function situacionDe(rawEmail: string, o: Opciones): Promise<Situacion> {
  const email = normalizeEmail(rawEmail);
  const emergencia = fixedAdmins().includes(email);
  if (!equipoConfigurada()) {
    return { configurada: false, emergencia, central: null, ultima: null, centralizado: false, local: await resolveAccess(email) };
  }

  const estado = await leerEstado(email);
  const edad = estado.entrada ? Math.max(0, Date.now() - estado.entrada.at) : Infinity;
  let central = estado.entrada && edad < FRESCA_MS ? estado.entrada.r : null;
  if (!central && !estado.caida) central = await o.preguntar(email).catch(() => null);

  const yaTeniaSesion = estado.entrada !== null && o.sesionDesde !== undefined && o.sesionDesde <= estado.entrada.at;
  const ultima = !central && estado.entrada && edad < GRACIA_MS && yaTeniaSesion ? estado.entrada.r : null;

  return { configurada: true, emergencia, central, ultima, centralizado: estado.centralizado || efectosDe(central).anotar, local: estado.local };
}

// La decisión de cada cuenta vale unos segundos en memoria, igual que el registro de usuarios (ACCESS_CACHE_MS en lib/users.ts): una
// pantalla dispara varios pedidos seguidos y no hace falta ir a Upstash por cada uno. Solo se guarda lo decidido con una respuesta
// vigente de la central; con la central caída se vuelve a mirar en cada pedido.
const MEMORIA_MS = 10 * 1000;
const memoria = new Map<string, { decision: Decision; hasta: number }>();

/** Si `email` entra a Pulso y qué ve. Es lo que llama el middleware en cada pedido. */
export async function resolverAcceso(rawEmail: string, o: Opciones): Promise<Decision> {
  const email = normalizeEmail(rawEmail);
  const sinCentral = { configurada: equipoConfigurada(), central: null, ultima: null, centralizado: false, local: null };
  // El acceso de emergencia no toca la red: tiene que andar con Upstash y con la central caídos.
  if (fixedAdmins().includes(email)) return decidirAcceso({ ...sinCentral, emergencia: true });
  if (!sinCentral.configurada) return decidirAcceso(await situacionDe(email, o));

  const guardada = memoria.get(email);
  if (guardada && guardada.hasta > Date.now()) return guardada.decision;
  const situacion = await situacionDe(email, o);
  const decision = decidirAcceso(situacion);
  if (situacion.central) {
    if (memoria.size > 500) memoria.clear();
    memoria.set(email, { decision, hasta: Date.now() + MEMORIA_MS });
  }
  return decision;
}

/** Si hoy los accesos se administran desde Gluon: lo que la central dijo recién o, si no contesta, la marca de que ya mandó. */
export async function mandaLaCentral(email: string, preguntar: Preguntar): Promise<boolean> {
  if (!equipoConfigurada()) return false;
  const s = await situacionDe(email, { preguntar });
  return s.central ? s.central.central : s.centralizado;
}

/**
 * La vuelta del login de una cuenta de afuera de los dominios de Taquion (ALLOWED_EMAIL_DOMAINS).
 *
 * Mientras decide la lista de Pulso, la restricción por dominio vale como siempre ("dominio"). Cuando manda la central deja de
 * aplicar: un proveedor con mail propio entra si su líder lo habilitó desde Gluon. Es un ingreso nuevo, así que con la central caída
 * espera: no hay última respuesta que valga. ADMIN_EMAILS no abre esta puerta: el acceso de emergencia es para cuentas de Taquion.
 */
export async function ingresoDeAfuera(email: string, preguntar: Preguntar): Promise<"entra" | "dominio" | Negado> {
  if (!equipoConfigurada()) return "dominio";
  const decision = decidirAcceso({ ...(await situacionDe(email, { preguntar })), emergencia: false, local: null });
  if (decision.entra) return "entra";
  return decision.manda === "central" ? decision.motivo : "dominio";
}
