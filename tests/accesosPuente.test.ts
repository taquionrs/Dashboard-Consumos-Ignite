// El puente con la base «equipo»: lo guardado en Upstash, la firma del pedido interno, el middleware de punta a punta y el apagado sin la variable. Correr: npm test
// No sale nada a la red: Upstash, la ruta interna y la central están simulados acá abajo.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer, type AddressInfo } from "node:net";
import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { CRON_PATHS, INTERNAL_ACCESS_PATH, isPublicShare, requiredAccess } from "../lib/access";
import type { AccesoCentral } from "../lib/accesoCore";
import {
  CABECERA_INTERNA,
  firmarPedido,
  firmarRespuesta,
  guardarRespuesta,
  ingresoDeAfuera,
  leerPedido,
  leerRespuesta,
  mandaLaCentral,
  resolverAcceso,
  situacionDe,
  tomarTurnoDeSiembra,
  ultimaSiembra,
} from "../lib/accesoPuente";
import { SESSION_COOKIE, signCookie, verifyCookie } from "../lib/auth";
import { accesoCentral, consultarCentral, describirError, sembrarAccesos } from "../lib/equipo";
import { middleware } from "../middleware";
import { POST as rutaInterna } from "../app/api/interno/acceso/route";

const PULSO = "https://pulso.prueba";
const UPSTASH = "https://upstash.prueba";
const SECRETO = "secreto-de-sesion-de-prueba-con-mas-de-32";
// Con forma de conexión, pero a un puerto local donde no hay nada: si algo llegara a usarla, no sale de esta máquina.
const CADENA = "postgres://nadie:nada@127.0.0.1:1/nada?sslmode=disable";
const TODAS = "finanzas,cuentas,campanas,anuncios,comparacion,alertas,web";

process.env.SESSION_SECRET = SECRETO;
process.env.OIDC_ISSUER = "https://equipo.prueba/cdn-cgi/access/sso/oidc/cliente";
process.env.OIDC_CLIENT_ID = "cliente-de-prueba";
process.env.OIDC_CLIENT_SECRET = "secreto-oidc-de-prueba";
process.env.KV_REST_API_URL = UPSTASH;
process.env.KV_REST_API_TOKEN = "token-de-prueba";
process.env.ADMIN_EMAILS = "tecnologia@taquion.com.ar";
delete process.env.PULSO_PUBLIC_URL;
delete process.env.ALLOWED_EMAIL_DOMAINS;
delete process.env.EQUIPO_DATABASE_URL;

// ---------------------------------------------------------------------------
// Lo simulado: Upstash, la central y la ruta interna
// ---------------------------------------------------------------------------

const textos = new Map<string, string>();
const usuarios = new Map<string, string>();
/** Con qué vencimiento se guardó cada clave ("EX 20", "PX 600000"). */
const vencimientos = new Map<string, string>();
let comandos: string[] = [];
let llamadasALaRuta = 0;
let rutaAnda = true;
/** Lo que contesta la base «equipo» por cada mail; null = no responde. */
let central: (mail: string) => AccesoCentral | null = () => null;
let preguntas: string[] = [];
let siembras = 0;
let siembra: () => number | null = () => 0;

function reiniciar() {
  textos.clear();
  usuarios.clear();
  vencimientos.clear();
  comandos = [];
  llamadasALaRuta = 0;
  rutaAnda = true;
  central = () => null;
  preguntas = [];
  siembras = 0;
  siembra = () => 0;
}

const dice = (manda: boolean, niveles: string[] = []): AccesoCentral => ({ central: manda, permitido: niveles.length > 0, nivel: niveles[0] ?? null, niveles, nombre: null });
const alta = (email: string, pages: string[], admin = false) => usuarios.set(email, JSON.stringify({ email, v: 2, pages, admin }));
const hace = (minutos: number) => Date.now() - minutos * 60 * 1000;
const guardada = (email: string, r: AccesoCentral, at: number) => textos.set(`pulso:equipo:acceso:${email}`, JSON.stringify({ r, at }));
const conCentral = () => (process.env.EQUIPO_DATABASE_URL = CADENA);
const sinCentral = () => delete process.env.EQUIPO_DATABASE_URL;

function redis([op, clave, ...resto]: (string | number)[]): unknown {
  const k = String(clave);
  switch (op) {
    case "HGET":
      return usuarios.get(String(resto[0])) ?? null;
    case "HGETALL":
      return [...usuarios].flat();
    case "LRANGE":
      return [];
    case "GET":
      return textos.get(k) ?? null;
    case "DEL":
      vencimientos.delete(k);
      return textos.delete(k) ? 1 : 0;
    case "SET": {
      const opciones = resto.slice(1).map(String);
      if (opciones.includes("NX") && textos.has(k)) return null;
      textos.set(k, String(resto[0]));
      const i = opciones.findIndex((o) => o === "EX" || o === "PX");
      if (i >= 0) vencimientos.set(k, `${opciones[i]} ${opciones[i + 1]}`);
      else vencimientos.delete(k);
      return "OK";
    }
    default:
      throw new Error(`Comando sin simular: ${op}`);
  }
}

const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const preguntar = async (mail: string) => (preguntas.push(mail), central(mail));
const sembrar = async () => (siembras++, siembra());

/** La ruta interna, con los mismos tres pasos que app/api/interno/acceso/route.ts; solo la central y la siembra son de mentira. */
async function ruta(init?: RequestInit): Promise<Response> {
  llamadasALaRuta++;
  if (!rutaAnda) return new Response("Error interno", { status: 500 });
  const pedido = await leerPedido(new Headers(init?.headers).get(CABECERA_INTERNA));
  if (!pedido) return json({ error: "Pedido sin firma válida." }, 401);
  return json({ respuesta: await firmarRespuesta(pedido, await consultarCentral(pedido.mail, { preguntar, sembrar })) });
}

globalThis.fetch = (async (destino: RequestInfo | URL, init?: RequestInit) => {
  const url = String(destino);
  if (url === `${UPSTASH}/pipeline`) {
    const pedidos = JSON.parse(String(init?.body)) as (string | number)[][];
    comandos.push(...pedidos.map((c) => c.slice(0, 2).join(" ")));
    return json(pedidos.map((c) => ({ result: redis(c) })));
  }
  if (url === PULSO + INTERNAL_ACCESS_PATH) return ruta(init);
  throw new Error(`Pedido inesperado a ${url}`);
}) as typeof fetch;

/** Una cookie de sesión de `email`. `haceMinutos`: desde cuándo existe la sesión. */
async function sesion(email: string, haceMinutos = 0): Promise<string> {
  if (!haceMinutos) return signCookie({ email }, SECRETO, 3600);
  const ahora = Math.floor(Date.now() / 1000);
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(ahora - haceMinutos * 60)
    .setExpirationTime(ahora + 3600)
    .sign(new TextEncoder().encode(SECRETO));
}

/** Un pedido de `email` a Pulso, pasado por el middleware de verdad. */
const pedir = async (email: string, camino = "/", haceMinutos = 0) =>
  middleware(new NextRequest(PULSO + camino, { headers: { cookie: `${SESSION_COOKIE}=${await sesion(email, haceMinutos)}` } }));

const paso = (res: Response) => res.headers.get("x-middleware-next") === "1";
const paginas = (res: Response) => res.headers.get("x-middleware-request-x-pulso-pages");
const esAdmin = (res: Response) => res.headers.get("x-middleware-request-x-pulso-admin") === "1";
const SIN_VERIFICAR = "No pudimos verificar tu acceso. Probá en unos minutos.";
const pedilaEnGluon = (email: string) => `La cuenta ${email} no tiene acceso a Pulso. Pedíselo a quien lidera Ignite o a Tecnología: los accesos se administran desde Taquion Gluon.`;

// ---------------------------------------------------------------------------
// El middleware, de punta a punta
// ---------------------------------------------------------------------------

test("sin EQUIPO_DATABASE_URL el middleware decide con el registro de Pulso y no toca nada de la central", async () => {
  reiniciar();
  sinCentral();
  alta("ana@taquion.com.ar", ["finanzas", "cuentas"]);

  const entra = await pedir("ana@taquion.com.ar");
  assert.ok(paso(entra));
  assert.equal(paginas(entra), "finanzas,cuentas");
  assert.equal(esAdmin(entra), false);

  const afuera = await pedir("beto@taquion.com.ar");
  assert.equal(afuera.status, 403);
  assert.match(await afuera.text(), /La cuenta beto@taquion\.com\.ar no tiene acceso a Pulso\. Pedile el alta a un administrador\./);

  // Lo mismo que antes: un HGET al registro por persona, y nada más.
  assert.deepEqual(comandos, ["HGET pulso:users", "HGET pulso:users"]);
  assert.equal(llamadasALaRuta, 0);
  assert.deepEqual([...textos.keys()], []);
});

test("mientras la central no manda (central = false) decide el registro de Pulso, y la lista se siembra una vez por hora", async () => {
  reiniciar();
  conCentral();
  central = () => dice(false);
  siembra = () => 2;
  alta("ana2@taquion.com.ar", ["web"]);

  const entra = await pedir("ana2@taquion.com.ar", "/web");
  assert.ok(paso(entra));
  assert.equal(paginas(entra), "web");
  const afuera = await pedir("beto2@taquion.com.ar", "/api/web/origen");
  assert.equal(afuera.status, 403);
  assert.deepEqual(await afuera.json(), { error: "La cuenta beto2@taquion.com.ar no tiene acceso a Pulso. Pedile el alta a un administrador." });

  assert.deepEqual(preguntas, ["ana2@taquion.com.ar", "beto2@taquion.com.ar"]);
  // Dos personas preguntaron; sembró solo la primera, que se llevó el turno de la hora.
  assert.equal(siembras, 1);
  assert.equal(vencimientos.get("pulso:equipo:siembra"), "EX 3600");
  assert.equal((await ultimaSiembra())?.agregados, 2);
  // Y no queda la marca: la central todavía no mandó nunca.
  assert.equal(textos.has("pulso:equipo:centralizado"), false);
});

test("cuando la central manda, entra quien ella permite, con sus secciones, y no quien figura en el registro viejo", async () => {
  reiniciar();
  conCentral();
  alta("ana3@taquion.com.ar", ["finanzas", "cuentas"], true);
  const enGluon: Record<string, string[]> = { "caro3@proveedor.com": ["web"], "dani3@taquion.com.ar": ["admin"], "eli3@taquion.com.ar": ["alertas", "campanas"] };
  central = (mail) => dice(true, enGluon[mail] ?? []);

  // Una sección, y de una cuenta de afuera de Taquion: el dominio ya no es un límite.
  const caro = await pedir("caro3@proveedor.com", "/web");
  assert.ok(paso(caro));
  assert.equal(paginas(caro), "web");
  assert.equal(esAdmin(caro), false);
  // Varias.
  assert.equal(paginas(await pedir("eli3@taquion.com.ar", "/medios")), "campanas,alertas");
  // `admin`: todas.
  const dani = await pedir("dani3@taquion.com.ar", "/cuentas");
  assert.equal(paginas(dani), TODAS);
  assert.equal(esAdmin(dani), true);

  // Figura en el registro de Pulso, con todo y como administradora, pero la central no la tiene.
  const pantalla = await pedir("ana3@taquion.com.ar");
  assert.equal(pantalla.status, 403);
  assert.ok((await pantalla.text()).includes(pedilaEnGluon("ana3@taquion.com.ar")));
  const datos = await pedir("ana3@taquion.com.ar", "/api/spend");
  assert.equal(datos.status, 403);
  assert.deepEqual(await datos.json(), { error: pedilaEnGluon("ana3@taquion.com.ar") });

  // Queda la marca, con vencimiento ninguno; no se sembró nada; y a la central se le preguntó una vez por persona.
  assert.ok(textos.has("pulso:equipo:centralizado"));
  assert.equal(vencimientos.has("pulso:equipo:centralizado"), false);
  assert.equal(siembras, 0);
  assert.deepEqual(preguntas, ["caro3@proveedor.com", "eli3@taquion.com.ar", "dani3@taquion.com.ar", "ana3@taquion.com.ar"]);
});

test("quien entra por la central solo abre sus secciones", async () => {
  reiniciar();
  conCentral();
  central = () => dice(true, ["web"]);
  // Una pantalla que no le toca lo lleva a la suya; una ruta de datos que no le toca, 403.
  const pantalla = await pedir("fede4@taquion.com.ar", "/cuentas");
  assert.equal(pantalla.status, 307);
  assert.equal(pantalla.headers.get("location"), `${PULSO}/web`);
  assert.equal((await pedir("fede4@taquion.com.ar", "/api/users")).status, 403);
});

test("con la central caída después de centralizar vale la última respuesta por unos minutos, y solo para una sesión que ya existía", async () => {
  reiniciar();
  conCentral();
  textos.set("pulso:equipo:centralizado", new Date(hace(60 * 24)).toISOString());
  alta("gabi5@taquion.com.ar", ["finanzas", "cuentas", "web"], true);
  guardada("eli5@taquion.com.ar", dice(true, ["cuentas"]), hace(5));
  guardada("fede5@taquion.com.ar", dice(true, ["cuentas"]), hace(11));
  guardada("hugo5@taquion.com.ar", dice(true), hace(5));

  // Tenía sesión desde antes de esa respuesta: se la respeta.
  const sigue = await pedir("eli5@taquion.com.ar", "/cuentas", 60);
  assert.ok(paso(sigue));
  assert.equal(paginas(sigue), "cuentas");
  // La misma persona con una sesión nueva: un ingreso nuevo espera.
  const nueva = await pedir("eli5@taquion.com.ar", "/cuentas?mes=2026-11");
  assert.equal(nueva.status, 503);
  const aviso = await nueva.text();
  assert.ok(aviso.includes(SIN_VERIFICAR));
  // «Reintentar» recarga esa misma dirección, sin que el aviso copie la ruta que vino en el pedido.
  assert.ok(aviso.includes('<a href="">Reintentar</a>'));
  assert.equal(aviso.includes("2026-11"), false);
  // La última respuesta ya es vieja.
  assert.equal((await pedir("fede5@taquion.com.ar", "/cuentas", 60)).status, 503);
  // La última respuesta era un «no»: sigue siendo un «no», no un «no pudimos verificar».
  assert.equal((await pedir("hugo5@taquion.com.ar", "/cuentas", 60)).status, 403);
  // Nunca se le preguntó por ella: no entra, aunque en el registro viejo figure con todo. A una ruta de datos, el mismo aviso.
  const vieja = await pedir("gabi5@taquion.com.ar", "/api/spend", 60);
  assert.equal(vieja.status, 503);
  assert.deepEqual(await vieja.json(), { error: SIN_VERIFICAR });

  // El primer pedido esperó a la central y dejó anotado que no contesta; los demás no volvieron a esperarla.
  assert.deepEqual(preguntas, ["eli5@taquion.com.ar"]);
  assert.equal(vencimientos.get("pulso:equipo:caida"), "EX 20");
});

test("con la central caída sin haber centralizado nunca, decide el registro de Pulso", async () => {
  reiniciar();
  conCentral();
  alta("ana6@taquion.com.ar", ["finanzas"]);
  const entra = await pedir("ana6@taquion.com.ar");
  assert.ok(paso(entra));
  assert.equal(paginas(entra), "finanzas");
  assert.equal((await pedir("beto6@taquion.com.ar")).status, 403);
  assert.equal(textos.has("pulso:equipo:centralizado"), false);
});

test("ADMIN_EMAILS entra a todo sin tocar la red, con la central caída y ya centralizado", async () => {
  reiniciar();
  conCentral();
  textos.set("pulso:equipo:centralizado", new Date().toISOString());
  const entra = await pedir("tecnologia@taquion.com.ar", "/usuarios");
  assert.ok(paso(entra));
  assert.equal(paginas(entra), TODAS);
  assert.equal(esAdmin(entra), true);
  assert.deepEqual(comandos, []);
  assert.equal(llamadasALaRuta, 0);
});

test("la ruta interna pasa sin sesión, y es la única: lo demás sigue cerrado", async () => {
  reiniciar();
  assert.ok(paso(await middleware(new NextRequest(PULSO + INTERNAL_ACCESS_PATH, { method: "POST" }))));
  for (const vecina of ["/api/interno", "/api/interno/acceso/otra", "/api/interno/accesos", "/api/users"]) {
    assert.equal((await middleware(new NextRequest(PULSO + vecina, { method: "POST" }))).status, 401, vecina);
  }
  // Si algún día el middleware dejara de nombrarla, queda cerrada para todos y no abierta.
  assert.equal(requiredAccess(INTERNAL_ACCESS_PATH), "deny");
  assert.equal(isPublicShare(INTERNAL_ACCESS_PATH), false);
  assert.equal(CRON_PATHS.includes(INTERNAL_ACCESS_PATH), false);
});

// ---------------------------------------------------------------------------
// La firma del pedido interno
// ---------------------------------------------------------------------------

test("la firma del pedido interno va y vuelve, y no sirve nada que no haya firmado este Pulso", async () => {
  const firmado = await firmarPedido(" Ana@Taquion.com.ar ");
  assert.ok(firmado);
  assert.equal(firmado.pedido.mail, "ana@taquion.com.ar");
  assert.deepEqual(await leerPedido(firmado.token), firmado.pedido);

  const otro = await firmarPedido("ana@taquion.com.ar");
  assert.ok(otro);
  assert.notEqual(otro.pedido.id, firmado.pedido.id);

  // Alterado, vacío o de otro tipo.
  const [cabeza, cuerpo, firma] = firmado.token.split(".");
  const cuerpoCambiado = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(cuerpo, "base64url").toString()), mail: "otra@taquion.com.ar" })).toString("base64url");
  for (const malo of [`${cabeza}.${cuerpoCambiado}.${firma}`, firmado.token.slice(0, -2), "", "abc", undefined, null, 7]) assert.equal(await leerPedido(malo), null, String(malo));

  // Una cookie de sesión no es un pedido interno, ni un pedido interno una cookie de sesión: salen del mismo secreto, pero no de la misma clave.
  assert.equal(await leerPedido(await signCookie({ email: "ana@taquion.com.ar" }, SECRETO, 3600)), null);
  assert.equal(await leerPedido(await signCookie({ mail: "ana@taquion.com.ar", aud: "pulso:interno:acceso:pedido", jti: "x" }, SECRETO, 3600)), null);
  assert.equal(await verifyCookie(firmado.token, SECRETO), null);

  // Firmado con el secreto de otro despliegue.
  process.env.SESSION_SECRET = "otro-secreto-de-sesion-de-prueba-distinto";
  assert.equal(await leerPedido(firmado.token), null);
  // Sin secreto no se firma ni se lee.
  process.env.SESSION_SECRET = "corto";
  assert.equal(await firmarPedido("ana@taquion.com.ar"), null);
  assert.equal(await leerPedido(firmado.token), null);
  process.env.SESSION_SECRET = SECRETO;
});

test("la respuesta de la ruta interna vale solo para el pedido que contesta", async () => {
  const a = await firmarPedido("ana@taquion.com.ar");
  const b = await firmarPedido("ana@taquion.com.ar");
  const c = await firmarPedido("beto@taquion.com.ar");
  assert.ok(a && b && c);
  const si = dice(true, ["web"]);

  const respuesta = await firmarRespuesta(a.pedido, si);
  assert.deepEqual(await leerRespuesta(respuesta, a.pedido), { r: si });
  // La de otro pedido de la misma persona, o de otra persona, no.
  assert.equal(await leerRespuesta(respuesta, b.pedido), null);
  assert.equal(await leerRespuesta(respuesta, c.pedido), null);
  assert.equal(await leerRespuesta(respuesta, { ...a.pedido, mail: "beto@taquion.com.ar" }), null);
  // El pedido mismo no sirve de respuesta, ni la respuesta de pedido.
  assert.equal(await leerRespuesta(a.token, a.pedido), null);
  assert.equal(await leerPedido(respuesta), null);
  // «La central no respondió» también viaja firmado.
  assert.deepEqual(await leerRespuesta(await firmarRespuesta(a.pedido, null), a.pedido), { r: null });
  // Una respuesta que no es la fila del contrato no se acepta.
  const clave = new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRETO), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode("pulso/interno/acceso/v1")));
  const rara = await new SignJWT({ mail: a.pedido.mail, r: { permitido: true } })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("pulso:interno:acceso:respuesta")
    .setJti(a.pedido.id)
    .setExpirationTime("30s")
    .sign(clave);
  assert.equal(await leerRespuesta(rara, a.pedido), null);
});

test("la ruta interna de verdad: sin firma válida responde 401; con firma, contesta firmado", async () => {
  reiniciar();
  sinCentral();
  const llamar = (cabecera?: string) => rutaInterna(new Request(PULSO + INTERNAL_ACCESS_PATH, { method: "POST", headers: cabecera ? { [CABECERA_INTERNA]: cabecera } : {} }));

  for (const mala of [undefined, "abc", await signCookie({ email: "ana@taquion.com.ar" }, SECRETO, 3600)]) {
    const res = await llamar(mala);
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: "Pedido sin firma válida." });
  }

  const firmado = await firmarPedido("ana@taquion.com.ar");
  assert.ok(firmado);
  const res = await llamar(firmado.token);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  // Sin la variable no hay a quién preguntarle: «no respondió», firmado para ese pedido.
  assert.deepEqual(await leerRespuesta((await res.json()).respuesta, firmado.pedido), { r: null });
  assert.deepEqual(comandos, []);
});

// ---------------------------------------------------------------------------
// Lo guardado en Upstash
// ---------------------------------------------------------------------------

test("una respuesta de la central vale un minuto sin volver a preguntar", async () => {
  reiniciar();
  conCentral();
  central = () => dice(true, ["web"]);
  const opciones = { preguntar };

  guardada("ana7@taquion.com.ar", dice(true, ["cuentas"]), hace(0.5));
  assert.deepEqual((await situacionDe("ana7@taquion.com.ar", opciones)).central, dice(true, ["cuentas"]));
  assert.deepEqual(preguntas, []);

  guardada("ana7@taquion.com.ar", dice(true, ["cuentas"]), hace(1.5));
  assert.deepEqual((await situacionDe("ana7@taquion.com.ar", opciones)).central, dice(true, ["web"]));
  assert.deepEqual(preguntas, ["ana7@taquion.com.ar"]);

  // Y la decisión de una persona vale unos segundos en memoria: el segundo pedido seguido ni siquiera va a Upstash.
  await resolverAcceso("beto7@taquion.com.ar", opciones);
  const antes = comandos.length;
  assert.deepEqual(await resolverAcceso("beto7@taquion.com.ar", opciones), { entra: true, manda: "central", pages: ["web"], admin: false });
  assert.equal(comandos.length, antes);
});

test("al guardar una respuesta: vence sola, levanta el aviso de caída y deja la marca una sola vez", async () => {
  reiniciar();
  conCentral();
  textos.set("pulso:equipo:caida", "antes");

  await guardarRespuesta(" Ana8@Taquion.com.ar ", dice(false));
  assert.equal(vencimientos.get("pulso:equipo:acceso:ana8@taquion.com.ar"), "PX 600000");
  assert.equal(textos.has("pulso:equipo:caida"), false);
  // central = false no deja marca.
  assert.equal(textos.has("pulso:equipo:centralizado"), false);

  await guardarRespuesta("ana8@taquion.com.ar", dice(true, ["web"]));
  const desde = textos.get("pulso:equipo:centralizado");
  assert.ok(desde);
  // La marca dice desde cuándo manda la central: otra respuesta no la pisa, y un central = false posterior no la borra.
  textos.set("pulso:equipo:centralizado", "2026-01-01T00:00:00.000Z");
  await guardarRespuesta("beto8@taquion.com.ar", dice(true));
  await guardarRespuesta("beto8@taquion.com.ar", dice(false));
  assert.equal(textos.get("pulso:equipo:centralizado"), "2026-01-01T00:00:00.000Z");
});

test("la siembra: un turno por hora, se reintenta pronto si falla y no corre cuando la central ya manda", async () => {
  reiniciar();
  conCentral();
  alta("ana9@taquion.com.ar", ["web"]);

  assert.equal(await tomarTurnoDeSiembra(), true);
  assert.equal(await tomarTurnoDeSiembra(), false);
  textos.delete("pulso:equipo:siembra");

  // Falla: no queda anotada como hecha y el turno se suelta a los cinco minutos, no a la hora.
  central = () => dice(false);
  siembra = () => null;
  await consultarCentral("ana9@taquion.com.ar", { preguntar, sembrar });
  assert.equal(siembras, 1);
  assert.equal(await ultimaSiembra(), null);
  assert.equal(vencimientos.get("pulso:equipo:siembra"), "EX 300");
  // Mientras dura ese turno, otro pedido no vuelve a sembrar.
  await consultarCentral("ana9@taquion.com.ar", { preguntar, sembrar });
  assert.equal(siembras, 1);

  // Sale bien: queda cuándo y cuántos agregó la central.
  textos.delete("pulso:equipo:siembra");
  siembra = () => 0;
  await consultarCentral("ana9@taquion.com.ar", { preguntar, sembrar });
  assert.equal(siembras, 2);
  assert.equal((await ultimaSiembra())?.agregados, 0);
  assert.equal(vencimientos.get("pulso:equipo:siembra"), "EX 3600");

  // La central ya manda: no se siembra más, aunque el turno esté libre.
  textos.delete("pulso:equipo:siembra");
  central = () => dice(true, ["web"]);
  await consultarCentral("ana9@taquion.com.ar", { preguntar, sembrar });
  assert.equal(siembras, 2);
  // Y si no responde, queda el aviso de caída.
  central = () => null;
  assert.equal(await consultarCentral("ana9@taquion.com.ar", { preguntar, sembrar }), null);
  assert.equal(vencimientos.get("pulso:equipo:caida"), "EX 20");
});

test("la pantalla de usuarios sabe si la lista de Pulso todavía decide", async () => {
  reiniciar();
  sinCentral();
  // Sin la variable: decide la lista de Pulso, y no se consulta nada.
  assert.equal(await mandaLaCentral("tecnologia@taquion.com.ar", preguntar), false);
  assert.deepEqual(comandos, []);
  assert.deepEqual(preguntas, []);

  conCentral();
  central = () => dice(false);
  assert.equal(await mandaLaCentral("ana10@taquion.com.ar", preguntar), false);
  central = () => dice(true);
  assert.equal(await mandaLaCentral("beto10@taquion.com.ar", preguntar), true);
  // No responde: vale la marca. Sin marca, sigue decidiendo la lista de Pulso; con marca, ya no.
  central = () => null;
  assert.equal(await mandaLaCentral("caro10@taquion.com.ar", preguntar), false);
  textos.set("pulso:equipo:centralizado", new Date().toISOString());
  assert.equal(await mandaLaCentral("dani10@taquion.com.ar", preguntar), true);
});

test("una cuenta de afuera de Taquion entra solo si la central manda y la permite en ese momento", async () => {
  reiniciar();
  sinCentral();
  // Sin la variable vale la restricción por dominio de siempre, sin consultar nada.
  assert.equal(await ingresoDeAfuera("ana11@proveedor.com", preguntar), "dominio");
  assert.deepEqual(comandos, []);

  conCentral();
  // La central todavía no manda, o no responde y nunca mandó: sigue valiendo el dominio.
  central = () => dice(false, ["web"]);
  assert.equal(await ingresoDeAfuera("ana11@proveedor.com", preguntar), "dominio");
  central = () => null;
  assert.equal(await ingresoDeAfuera("beto11@proveedor.com", preguntar), "dominio");

  central = (mail) => dice(true, mail === "caro11@proveedor.com" ? ["web"] : []);
  assert.equal(await ingresoDeAfuera("caro11@proveedor.com", preguntar), "entra");
  assert.equal(await ingresoDeAfuera("dani11@proveedor.com", preguntar), "sin-acceso");

  // Ya centralizado y la central caída: un ingreso nuevo espera, aunque haya una respuesta de hace minutos que lo permitía.
  textos.set("pulso:equipo:centralizado", new Date().toISOString());
  central = () => null;
  guardada("eli11@proveedor.com", dice(true, ["web"]), hace(5));
  assert.equal(await ingresoDeAfuera("eli11@proveedor.com", preguntar), "sin-verificar");
  // Estar en ADMIN_EMAILS no abre la puerta del dominio.
  process.env.ADMIN_EMAILS = "tecnologia@taquion.com.ar, fede11@proveedor.com";
  assert.equal(await ingresoDeAfuera("fede11@proveedor.com", preguntar), "sin-verificar");
  process.env.ADMIN_EMAILS = "tecnologia@taquion.com.ar";
});

// ---------------------------------------------------------------------------
// La conexión a la base (lib/equipo.ts)
// ---------------------------------------------------------------------------

test("sin EQUIPO_DATABASE_URL la conexión a la base queda apagada", async () => {
  reiniciar();
  sinCentral();
  assert.equal(await accesoCentral("ana@taquion.com.ar"), null);
  assert.equal(await sembrarAccesos(), null);
  assert.equal(await consultarCentral("ana@taquion.com.ar"), null);
  assert.deepEqual(comandos, []);
  process.env.EQUIPO_DATABASE_URL = "   ";
  assert.equal(await accesoCentral("ana@taquion.com.ar"), null);
  assert.equal(await consultarCentral("ana@taquion.com.ar"), null);
  sinCentral();
});

test("los errores de la base no muestran la cadena de conexión ni ninguna de sus partes", () => {
  const cadena = "postgresql://equipo_plataformas.abcdefghijklmnop:Cl4ve%2FSecreta@aws-0-sa-east-1.pooler.ejemplo.com:6543/postgres";
  const sinSecretos = (texto: string) => {
    for (const parte of [cadena, "Cl4ve", "Secreta", "equipo_plataformas.abcdefghijklmnop", "pooler.ejemplo.com", "6543", "10.20.30.40"]) assert.equal(texto.includes(parte), false, `${parte} en «${texto}»`);
  };

  const red = describirError(Object.assign(new Error("write CONNECT_TIMEOUT aws-0-sa-east-1.pooler.ejemplo.com:6543"), { code: "CONNECT_TIMEOUT" }), cadena);
  assert.equal(red, "CONNECT_TIMEOUT — write CONNECT_TIMEOUT •••");
  sinSecretos(red);

  // Node nombra la dirección a la que resolvió el servidor, que no está escrita en la cadena.
  sinSecretos(describirError(Object.assign(new Error("connect ECONNREFUSED 10.20.30.40:6543"), { code: "ECONNREFUSED", address: "10.20.30.40", port: 6543 }), cadena));
  sinSecretos(describirError(Object.assign(new Error("connect ECONNREFUSED 2600:1f18:aa:bb::1:6543"), { code: "ECONNREFUSED", address: "2600:1f18:aa:bb::1", port: 6543 }), cadena));

  const clave = describirError(Object.assign(new Error('password authentication failed for user "equipo_plataformas.abcdefghijklmnop"'), { code: "28P01" }), cadena);
  assert.equal(clave, '28P01 — password authentication failed for user "•••"');

  // Aunque el mensaje traiga la cadena entera, con la contraseña escrita de las dos formas, o una cadena que no es la configurada.
  sinSecretos(describirError(new Error(`no se pudo conectar a ${cadena} (clave Cl4ve/Secreta)`), cadena));
  sinSecretos(describirError(new Error(`falló ${cadena}`), "otra cosa"));
  // Lo que sí sirve para entender qué pasó queda.
  assert.equal(describirError(Object.assign(new Error("permission denied for function acceso_a"), { code: "42501" }), cadena), "42501 — permission denied for function acceso_a");
  assert.equal(describirError("texto suelto", cadena), "texto suelto");
});

test("si la base no está, accesoCentral devuelve null y lo que queda en el log no delata la conexión", async () => {
  reiniciar();
  // Un puerto local que se acaba de cerrar: ahí no atiende nadie.
  const puerto = await new Promise<number>((resolver, rechazar) => {
    const servidor = createServer();
    servidor.once("error", rechazar);
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = servidor.address() as AddressInfo;
      servidor.close(() => resolver(port));
    });
  });
  process.env.EQUIPO_DATABASE_URL = `postgres://usuario_reservado:clave-reservada@127.0.0.1:${puerto}/base?sslmode=disable`;
  const avisos: string[] = [];
  const original = console.error;
  console.error = (...partes: unknown[]) => void avisos.push(partes.join(" "));
  try {
    assert.equal(await accesoCentral("ana@taquion.com.ar"), null);
  } finally {
    console.error = original;
    sinCentral();
  }
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /^\[equipo\] acceso_a: /);
  for (const parte of ["clave-reservada", "usuario_reservado", "127.0.0.1", String(puerto), "ana@taquion.com.ar"]) assert.equal(avisos[0].includes(parte), false, `${parte} en «${avisos[0]}»`);
});

// ---------------------------------------------------------------------------
// Va última: deja anotado en la memoria de este proceso que la ruta no contesta.
// ---------------------------------------------------------------------------

test("si la ruta interna no contesta, el middleware no insiste en cada pedido ni se lo anota a los demás despliegues", async () => {
  reiniciar();
  conCentral();
  rutaAnda = false;
  alta("ana12@taquion.com.ar", ["web"]);
  alta("beto12@taquion.com.ar", ["web"]);

  // Nunca centralizó: decide el registro de Pulso.
  assert.equal(paginas(await pedir("ana12@taquion.com.ar", "/web")), "web");
  assert.equal(llamadasALaRuta, 1);
  // El pedido siguiente no vuelve a probar la ruta.
  assert.equal(paginas(await pedir("beto12@taquion.com.ar", "/web")), "web");
  assert.equal(llamadasALaRuta, 1);
  // Que la ruta de ESTE despliegue no ande no es que la central esté caída: en Upstash, que comparten todos, no queda nada.
  assert.equal(textos.has("pulso:equipo:caida"), false);

  // Ya centralizado, sin ruta no hay cómo verificar.
  textos.set("pulso:equipo:centralizado", new Date().toISOString());
  assert.equal((await pedir("caro12@taquion.com.ar", "/web")).status, 503);
});
