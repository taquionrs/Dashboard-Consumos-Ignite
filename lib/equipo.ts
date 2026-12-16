import postgres from "postgres";
import { efectosDe, leerAcceso, listaParaSembrar, PLATAFORMA, type AccesoCentral } from "./accesoCore";
import { anotarCaida, anotarSiembra, equipoConfigurada, guardarRespuesta, posponerSiembra, tomarTurnoDeSiembra } from "./accesoPuente";
import { fixedAdmins, normalizeEmail } from "./auth";
import { listUsers } from "./users";

/**
 * La base central «equipo» vista desde Pulso: ahí, desde Taquion Gluon, quien lidera cada área define quién entra a sus plataformas.
 * El contrato es docs/contrato.md del repo base-equipo. Pulso entra con el rol `equipo_plataformas`, que no puede leer ninguna tabla:
 * solo ejecuta `equipo.acceso_a('pulso', mail)` y `equipo.sembrar_accesos('pulso', lista)`.
 *
 * SOLO RUNTIME NODE. El middleware corre en Edge, donde no se puede abrir una conexión de Postgres: él pregunta por la ruta interna
 * app/api/interno/acceso (ver lib/accesoPuente.ts). Este archivo no se importa desde middleware.ts ni desde nada que él importe.
 *
 * Variable: EQUIPO_DATABASE_URL (la conexión por el pooler compartido, en modo transacción). Sin ella todo esto queda apagado y
 * Pulso funciona como antes. Es una credencial: los errores NUNCA la incluyen, ni entera ni por partes (ver describirError).
 */

/** Lo que se espera a la base, entre conectar y consultar. Pasado eso es «la central no responde». */
const ESPERA_MS = 3000;
/**
 * Una conexión se vuelve a usar solo si se usó hace instantes. Entre un pedido y otro la función queda congelada y el pooler puede
 * cerrar la conexión sin que acá se note: usarla sería esperar ESPERA_MS para nada y dar por caída a una central que anda.
 */
const REUSO_MS = 15 * 1000;
/** Con qué nombre queda la siembra en `equipo.cambios` (contrato, 1.3: un proceso automático pone su nombre). */
const AUTOR = "sincronizacion-pulso";

const leerCadena = () => (process.env.EQUIPO_DATABASE_URL ?? "").trim();

interface Conexion {
  sql: postgres.Sql;
  cadena: string;
  usadaEl: number;
}

let conexion: Conexion | null = null;

/** Cierra `cual` y, si es la vigente, la saca. Va por nombre: un pedido que falló no tiene que cerrar la conexión nueva que ya abrió otro. */
function descartar(cual: Conexion | null): void {
  if (!cual) return;
  if (conexion === cual) conexion = null;
  // Sin esperar: lo que quede en vuelo se corta. Una conexión a medio morir no se reutiliza.
  cual.sql.end({ timeout: 0 }).catch(() => undefined);
}

/** TLS siempre, salvo que la cadena diga otra cosa (`sslmode=disable` para un Postgres local de prueba). */
function pideTls(cadena: string): boolean {
  try {
    const parametros = new URL(cadena).searchParams;
    return !parametros.has("sslmode") && !parametros.has("ssl");
  } catch {
    return true;
  }
}

/** La conexión, que se abre recién con la primera consulta. `reusada`: ya había servido a un pedido anterior. */
function abrir(): { actual: Conexion; reusada: boolean } {
  const cadena = leerCadena();
  if (conexion && (conexion.cadena !== cadena || Date.now() - conexion.usadaEl > REUSO_MS)) descartar(conexion);
  const reusada = conexion !== null;
  const actual: Conexion = conexion ?? {
    sql: postgres(cadena, {
      // Modo transacción del pooler (contrato, 1.2): sin sentencias preparadas y una conexión por invocación.
      prepare: false,
      max: 1,
      connect_timeout: ESPERA_MS / 1000,
      idle_timeout: REUSO_MS / 1000,
      // El rol no lee tablas y las dos consultas devuelven un JSON y un entero: no hace falta ir a buscar los tipos al conectar.
      fetch_types: false,
      connection: { application_name: "pulso" },
      onnotice: () => undefined,
      ...(pideTls(cadena) ? { ssl: "require" as const } : {}),
    }),
    cadena,
    usadaEl: 0,
  };
  actual.usadaEl = Date.now();
  conexion = actual;
  return { actual, reusada };
}

function conEspera<T>(consulta: PromiseLike<T>): Promise<T> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const espera = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(Object.assign(new Error("La base no respondió a tiempo."), { code: "ESPERA_AGOTADA" })), ESPERA_MS);
  });
  return Promise.race([consulta, espera]).finally(() => clearTimeout(reloj));
}

const CORTES = ["CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED", "ECONNRESET", "EPIPE"];

/** Corre `consulta` contra la base, con la espera puesta. Ante cualquier falla la conexión se descarta. */
async function enLaBase<T>(consulta: (sql: postgres.Sql) => PromiseLike<T>): Promise<T> {
  for (let intento = 1; ; intento++) {
    const { actual, reusada } = abrir();
    try {
      return await conEspera(consulta(actual.sql));
    } catch (err) {
      descartar(actual);
      // Una conexión que quedó de un pedido anterior pudo cortarse mientras la función dormía: eso no es la central caída. Se prueba
      // una vez más con una nueva. Si lo que pasó fue que no contestó a tiempo, no: ya se esperó lo que había para esperar.
      const cortada = reusada && intento === 1 && CORTES.includes(String((err as { code?: unknown } | null)?.code));
      if (!cortada) throw err;
    }
  }
}

/**
 * Un error de la base contado en una línea, sin la cadena de conexión ni ninguna de sus partes (contraseña, usuario, servidor). Los
 * errores del cliente traen el servidor y el puerto en el mensaje, y los de autenticación el usuario: por eso se limpia el texto y
 * nunca se registra el error entero (que además lleva los parámetros de la consulta).
 */
export function describirError(err: unknown, cadena: string): string {
  const e = err as { code?: unknown; message?: unknown; address?: unknown; port?: unknown } | null | undefined;
  const codigo = typeof e?.code === "string" && /^[A-Za-z0-9_]{1,40}$/.test(e.code) ? e.code : "";
  let texto = typeof e?.message === "string" ? e.message : String(err);

  const partes = new Set<string>([cadena]);
  // Los errores de red nombran la dirección a la que resolvió el servidor, que no está escrita en la cadena.
  if (typeof e?.address === "string") partes.add(e.address).add(`${e.address}:${e.port}`);
  try {
    const u = new URL(cadena);
    for (const parte of [u.password, u.username, u.hostname, u.host]) {
      partes.add(parte);
      try {
        partes.add(decodeURIComponent(parte));
      } catch {
        // Un % suelto: alcanza con la forma tal cual está escrita.
      }
    }
  } catch {
    // Cadena mal escrita: se limpia entera y por los patrones de abajo.
  }
  // Las más largas primero, para que una parte no deje a la vista el resto de otra que la contiene.
  for (const parte of [...partes].filter((p) => p.length >= 3).sort((a, b) => b.length - a.length)) texto = texto.split(parte).join("•••");
  texto = texto.replace(/postgres(?:ql)?:\/\/\S+/gi, "•••").replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, "•••");

  return `${codigo ? codigo + " — " : ""}${texto.slice(0, 200)}`;
}

function avisar(que: string, err: unknown): void {
  console.error(`[equipo] ${que}: ${describirError(err, leerCadena())}`);
}

/**
 * Lo que la central dice de `mail`: `{ central, permitido, nivel, niveles, nombre }`. null si no está EQUIPO_DATABASE_URL, si la base
 * no responde en ESPERA_MS o si contesta algo que no es la fila del contrato.
 */
export async function accesoCentral(mail: string): Promise<AccesoCentral | null> {
  if (!leerCadena()) return null;
  try {
    // to_jsonb: la fila llega como un solo JSON y `niveles` (text[]) como arreglo, sin depender de cómo el cliente lea cada tipo.
    const filas = await enLaBase((sql) => sql<{ fila: unknown }[]>`select to_jsonb(a) as fila from equipo.acceso_a(${PLATAFORMA}, ${normalizeEmail(mail)}) as a`);
    const acceso = leerAcceso(filas[0]?.fila);
    if (!acceso) throw Object.assign(new Error("acceso_a no devolvió la fila del contrato."), { code: "FILA_INESPERADA" });
    return acceso;
  } catch (err) {
    avisar("acceso_a", err);
    return null;
  }
}

/**
 * Le manda a la central la lista de Pulso (contrato, 4.5): cada mail con sus secciones como niveles, y `admin` si administra. La
 * central agrega los que le faltan y no toca los que ya tiene; cuando ya manda, no hace nada. Devuelve cuántos agregó, o null si no
 * se pudo (sin EQUIPO_DATABASE_URL, o falló Upstash o la base).
 */
export async function sembrarAccesos(): Promise<number | null> {
  if (!leerCadena()) return null;
  try {
    const { users } = await listUsers();
    const lista = listaParaSembrar(users, fixedAdmins());
    if (lista.length === 0) return 0;
    return await enLaBase((sql) =>
      sql.begin(async (tx) => {
        // Es una transacción que escribe: arranca diciendo quién es (contrato, 1.3).
        await tx`select set_config('equipo.autor', ${AUTOR}, true)`;
        const [fila] = await tx<{ agregados: number }[]>`select equipo.sembrar_accesos(${PLATAFORMA}, ${tx.json(lista)}) as agregados`;
        return Number(fila?.agregados) || 0;
      }),
    );
  } catch (err) {
    avisar("sembrar_accesos", err);
    return null;
  }
}

/**
 * La pregunta completa, como la hacen la ruta interna (para el middleware), la vuelta del login y la API de usuarios: consulta, deja
 * la respuesta en Upstash para el próximo minuto y la marca si la central ya manda y, si todavía no manda, le siembra la lista de
 * Pulso (una vez por hora). Si no responde, lo anota para que nadie más se quede esperándola.
 *
 * `con` existe para probarla sin base (tests/accesosPuente.test.ts): quién contesta por la central y quién siembra.
 */
export async function consultarCentral(
  mail: string,
  con: { preguntar?: (mail: string) => Promise<AccesoCentral | null>; sembrar?: () => Promise<number | null> } = {},
): Promise<AccesoCentral | null> {
  if (!equipoConfigurada()) return null;
  const respuesta = await (con.preguntar ?? accesoCentral)(mail);
  try {
    if (!respuesta) {
      await anotarCaida();
    } else {
      await guardarRespuesta(mail, respuesta);
      if (efectosDe(respuesta).sembrar && (await tomarTurnoDeSiembra())) {
        const agregados = await (con.sembrar ?? sembrarAccesos)();
        if (agregados === null) await posponerSiembra();
        else await anotarSiembra(agregados);
      }
    }
  } catch (err) {
    // Upstash falló al guardar: lo que dijo la central vale igual para este pedido.
    console.error(`[equipo] no se pudo guardar en Upstash: ${String((err as Error)?.message || err).slice(0, 200)}`);
  }
  return respuesta;
}
