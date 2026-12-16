// Quién entra a Pulso cuando los accesos se administran desde Taquion Gluon: la decisión, los niveles y la lista que se siembra (lib/accesoCore.ts). Correr: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { PAGE_KEYS, type Access } from "../lib/access";
import {
  accesoDeNiveles,
  ADMINISTRADO_EN_GLUON,
  decidirAcceso,
  efectosDe,
  leerAcceso,
  listaParaSembrar,
  MENSAJE_SIN_VERIFICAR,
  mensajeSinAcceso,
  nivelesDe,
  PLATAFORMA,
  type AccesoCentral,
  type Situacion,
} from "../lib/accesoCore";
import { parseRecord } from "../lib/users";

const TODAS = ["finanzas", "cuentas", "campanas", "anuncios", "comparacion", "alertas", "web"];

/** Lo que contesta acá la central: `central` es si ya manda. */
const dice = (central: boolean, niveles: string[] = [], nombre: string | null = null): AccesoCentral => ({
  central,
  permitido: niveles.length > 0,
  nivel: niveles[0] ?? null,
  niveles,
  nombre,
});

const LOCAL: Access = { pages: ["finanzas", "cuentas"], admin: false };

/** Una situación con todo apagado; cada prueba cambia lo que le importa. */
const situacion = (s: Partial<Situacion>): Situacion => ({ configurada: true, emergencia: false, central: null, ultima: null, centralizado: false, local: null, ...s });

// ---------------------------------------------------------------------------
// La decisión
// ---------------------------------------------------------------------------

test("sin EQUIPO_DATABASE_URL decide la lista de Pulso, exactamente como hoy", () => {
  assert.deepEqual(decidirAcceso(situacion({ configurada: false, local: LOCAL })), { entra: true, manda: "local", ...LOCAL });
  assert.deepEqual(decidirAcceso(situacion({ configurada: false, local: null })), { entra: false, manda: "local", motivo: "sin-acceso" });
  // Aunque haya quedado algo de la central (una respuesta, la marca), sin la variable no se mira.
  const conRestos = situacion({ configurada: false, local: LOCAL, central: dice(true), ultima: dice(true, ["web"]), centralizado: true });
  assert.deepEqual(decidirAcceso(conRestos), { entra: true, manda: "local", ...LOCAL });
  assert.deepEqual(decidirAcceso({ ...conRestos, local: null }), { entra: false, manda: "local", motivo: "sin-acceso" });
});

test("la central responde central = false: decide la lista de Pulso y hay que sembrarla", () => {
  assert.deepEqual(decidirAcceso(situacion({ central: dice(false), local: LOCAL })), { entra: true, manda: "local", ...LOCAL });
  assert.deepEqual(decidirAcceso(situacion({ central: dice(false), local: null })), { entra: false, manda: "local", motivo: "sin-acceso" });
  // Lo que la central tenga cargado todavía no tiene efecto: no da acceso a quien no está en la lista de Pulso.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(false, ["web"]), local: null })), { entra: false, manda: "local", motivo: "sin-acceso" });
  assert.deepEqual(efectosDe(dice(false)), { anotar: false, sembrar: true });
});

test("la central responde central = true y permite: las secciones salen de sus niveles", () => {
  // Una sección.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, ["web"]), local: LOCAL })), { entra: true, manda: "central", pages: ["web"], admin: false });
  // Varias, en el orden de Pulso y no en el que vengan.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, ["alertas", "campanas", "finanzas"]) })), {
    entra: true,
    manda: "central",
    pages: ["finanzas", "campanas", "alertas"],
    admin: false,
  });
  // `admin` es «ve todas las secciones», aunque no venga ninguna otra.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, ["admin"]) })), { entra: true, manda: "central", pages: TODAS, admin: true });
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, ["web", "admin"]) })), { entra: true, manda: "central", pages: TODAS, admin: true });
  // Todas las secciones una por una no es `admin`: las ve todas, pero no abre /usuarios.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, TODAS) })), { entra: true, manda: "central", pages: TODAS, admin: false });
  assert.deepEqual(efectosDe(dice(true, ["web"])), { anotar: true, sembrar: false });
});

test("la central responde central = true y no permite: no entra aunque la lista de Pulso diga que sí", () => {
  const negado = { entra: false, manda: "central", motivo: "sin-acceso" };
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true), local: LOCAL })), negado);
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true), local: { pages: PAGE_KEYS, admin: true } })), negado);
  // Permitido, pero con niveles que Pulso no conoce: no se supone ningún permiso.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true, ["analista", "Finanzas", ""]), local: LOCAL })), negado);
  // `permitido = false` manda aunque la fila traiga niveles.
  assert.deepEqual(decidirAcceso(situacion({ central: { ...dice(true, ["admin"]), permitido: false }, local: LOCAL })), negado);
  // Igual deja la marca: la central ya manda.
  assert.deepEqual(efectosDe(dice(true)), { anotar: true, sembrar: false });
});

test("la central no responde y nunca mandó: decide la lista de Pulso", () => {
  assert.deepEqual(decidirAcceso(situacion({ central: null, centralizado: false, local: LOCAL })), { entra: true, manda: "local", ...LOCAL });
  assert.deepEqual(decidirAcceso(situacion({ central: null, centralizado: false, local: null })), { entra: false, manda: "local", motivo: "sin-acceso" });
  // Una última respuesta de cuando todavía no mandaba no cambia nada.
  assert.deepEqual(decidirAcceso(situacion({ ultima: dice(false), local: LOCAL })), { entra: true, manda: "local", ...LOCAL });
  assert.deepEqual(efectosDe(null), { anotar: false, sembrar: false });
});

test("la central no responde y ya mandó: vale la última respuesta de hace minutos, y sin ella se niega", () => {
  const caida = { central: null, centralizado: true, local: LOCAL };
  // Con última respuesta: se respeta tal cual, para bien y para mal.
  assert.deepEqual(decidirAcceso(situacion({ ...caida, ultima: dice(true, ["anuncios", "alertas"]) })), {
    entra: true,
    manda: "central",
    pages: ["anuncios", "alertas"],
    admin: false,
  });
  assert.deepEqual(decidirAcceso(situacion({ ...caida, ultima: dice(true) })), { entra: false, manda: "central", motivo: "sin-acceso" });
  // Sin última respuesta: no se pudo verificar. Nunca la lista vieja, ni para quien figura en ella con todo.
  const sinVerificar = { entra: false, manda: "central", motivo: "sin-verificar" };
  assert.deepEqual(decidirAcceso(situacion({ ...caida, ultima: null })), sinVerificar);
  assert.deepEqual(decidirAcceso(situacion({ ...caida, ultima: null, local: { pages: PAGE_KEYS, admin: true } })), sinVerificar);
  // Una última respuesta que decía «todavía no mando» tampoco devuelve a la lista vieja.
  assert.deepEqual(decidirAcceso(situacion({ ...caida, ultima: dice(false) })), sinVerificar);
});

test("si la central vuelve a responder, manda lo que diga ahora y no la marca ni lo último guardado", () => {
  // Respondió central = false con la marca puesta (alguien la sacó de «integrada» en Gluon): decide la lista de Pulso.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(false), centralizado: true, local: LOCAL })), { entra: true, manda: "local", ...LOCAL });
  // Lo de recién le gana a lo último guardado.
  assert.deepEqual(decidirAcceso(situacion({ central: dice(true), ultima: dice(true, ["web"]), centralizado: true, local: LOCAL })), {
    entra: false,
    manda: "central",
    motivo: "sin-acceso",
  });
});

test("ADMIN_EMAILS es el acceso de emergencia: entra y ve todo, pase lo que pase con la central", () => {
  const todo = { entra: true, manda: "emergencia", pages: TODAS, admin: true };
  assert.deepEqual(decidirAcceso(situacion({ emergencia: true, configurada: false })), todo);
  assert.deepEqual(decidirAcceso(situacion({ emergencia: true, central: dice(false) })), todo);
  assert.deepEqual(decidirAcceso(situacion({ emergencia: true, central: dice(true) })), todo);
  assert.deepEqual(decidirAcceso(situacion({ emergencia: true, central: null, centralizado: true })), todo);
});

test("los avisos dicen a quién pedirle el acceso según quién lo administra", () => {
  assert.equal(mensajeSinAcceso("ana@taquion.com.ar", "local"), "La cuenta ana@taquion.com.ar no tiene acceso a Pulso. Pedile el alta a un administrador.");
  assert.equal(
    mensajeSinAcceso("ana@proveedor.com", "central"),
    "La cuenta ana@proveedor.com no tiene acceso a Pulso. Pedíselo a quien lidera Ignite o a Tecnología: los accesos se administran desde Taquion Gluon.",
  );
  assert.equal(MENSAJE_SIN_VERIFICAR, "No pudimos verificar tu acceso. Probá en unos minutos.");
  assert.equal(ADMINISTRADO_EN_GLUON, "Los accesos a Pulso se administran desde Taquion Gluon");
});

// ---------------------------------------------------------------------------
// Niveles de la central ↔ secciones de Pulso
// ---------------------------------------------------------------------------

test("los niveles de la central son las secciones de Pulso, una por una, más admin", () => {
  assert.equal(PLATAFORMA, "pulso");
  // Los que tiene cargados la plataforma «pulso» en la base «equipo». Una sección nueva en Pulso hay que darla de alta ahí como nivel:
  // si no, nadie la puede otorgar desde Gluon.
  assert.deepEqual(PAGE_KEYS, TODAS);
  for (const seccion of PAGE_KEYS) {
    assert.deepEqual(accesoDeNiveles([seccion]), { pages: [seccion], admin: false });
    assert.deepEqual(nivelesDe({ pages: [seccion], admin: false }), [seccion]);
  }
  assert.deepEqual(accesoDeNiveles(["admin"]), { pages: TODAS, admin: true });
  assert.equal(accesoDeNiveles([]), null);
  assert.equal(accesoDeNiveles(["consulta", "ADMIN", " web"]), null);
  // Ida y vuelta: lo que se siembra de una persona es lo que después le devuelve la central.
  for (const acceso of [LOCAL, { pages: ["campanas", "anuncios", "comparacion", "alertas"], admin: false }, { pages: ["web"], admin: false }] as Access[]) {
    assert.deepEqual(accesoDeNiveles(nivelesDe(acceso)), acceso);
  }
});

test("la fila de acceso_a se lee con cuidado: lo que no cumple el contrato no es un sí", () => {
  assert.deepEqual(leerAcceso({ central: true, permitido: true, nivel: "web", niveles: ["web", "alertas"], nombre: " Ana Pérez " }), {
    central: true,
    permitido: true,
    nivel: "web",
    niveles: ["web", "alertas"],
    nombre: "Ana Pérez",
  });
  assert.deepEqual(leerAcceso({ central: false, permitido: false, nivel: null, niveles: [], nombre: null }), dice(false));
  // Faltan los dos datos que deciden, o no son verdadero/falso: no se entiende, y eso vale como «no respondió».
  for (const mala of [null, undefined, "t", 1, [], {}, { central: true }, { permitido: true }, { central: "true", permitido: "true" }, { central: 1, permitido: 1 }]) {
    assert.equal(leerAcceso(mala), null, JSON.stringify(mala));
  }
  // Lo demás se acomoda: niveles que no son texto se descartan, un nombre vacío es «no se sabe».
  assert.deepEqual(leerAcceso({ central: true, permitido: true, niveles: ["web", 7, null], nombre: "  " }), { central: true, permitido: true, nivel: null, niveles: ["web"], nombre: null });
  assert.deepEqual(leerAcceso({ central: true, permitido: true, niveles: "{web}" }), { central: true, permitido: true, nivel: null, niveles: [], nombre: null });
});

// ---------------------------------------------------------------------------
// La lista que se siembra
// ---------------------------------------------------------------------------

test("la siembra manda cada mail con sus secciones como niveles, y admin si lo es", () => {
  const lista = listaParaSembrar([
    { email: "ana@taquion.com.ar", pages: ["finanzas", "cuentas"], admin: false },
    { email: "beto@taquion.com.ar", pages: ["alertas", "campanas"], admin: true },
    { email: "caro@taquion.com.ar", pages: [], admin: true },
  ]);
  assert.deepEqual(lista, [
    { mail: "ana@taquion.com.ar", niveles: ["finanzas", "cuentas"] },
    { mail: "beto@taquion.com.ar", niveles: ["campanas", "alertas", "admin"] },
    { mail: "caro@taquion.com.ar", niveles: ["admin"] },
  ]);
  // Es, tal cual, el arreglo que espera equipo.sembrar_accesos.
  assert.equal(
    JSON.stringify(lista.slice(0, 2)),
    '[{"mail":"ana@taquion.com.ar","niveles":["finanzas","cuentas"]},{"mail":"beto@taquion.com.ar","niveles":["campanas","alertas","admin"]}]',
  );
});

test("la siembra no manda renglones que la central saltearía ni repite un mail", () => {
  const lista = listaParaSembrar([
    { email: "  Ana@Taquion.com.ar ", pages: ["web"], admin: false },
    { email: "ana@taquion.com.ar", pages: ["finanzas"], admin: false },
    { email: "sin-nada@taquion.com.ar", pages: [], admin: false },
    { email: "", pages: ["web"], admin: false },
    { email: "rara@taquion.com.ar", pages: ["web", "inventada" as never], admin: false },
  ]);
  assert.deepEqual(lista, [
    { mail: "ana@taquion.com.ar", niveles: ["finanzas", "web"] },
    { mail: "rara@taquion.com.ar", niveles: ["web"] },
  ]);
  assert.deepEqual(listaParaSembrar([]), []);
});

test("la siembra incluye a los administradores fijos, con todo, sin duplicar a quien ya está en la lista", () => {
  const lista = listaParaSembrar([{ email: "ana@taquion.com.ar", pages: ["web"], admin: false }], ["tecnologia@taquion.com.ar", "ANA@taquion.com.ar"]);
  assert.deepEqual(lista, [
    { mail: "ana@taquion.com.ar", niveles: [...TODAS, "admin"] },
    { mail: "tecnologia@taquion.com.ar", niveles: [...TODAS, "admin"] },
  ]);
});

test("un registro viejo que entra a Cuentas por tener Finanzas viaja con los dos niveles", () => {
  // Así entra hoy (ver parseRecord en lib/users.ts): si se sembrara solo `finanzas`, el día del pase perdería Cuentas.
  const viejo = parseRecord(JSON.stringify({ email: "dani@taquion.com.ar", pages: ["finanzas"], admin: false }));
  const nuevo = parseRecord(JSON.stringify({ email: "eli@taquion.com.ar", v: 2, pages: ["finanzas"], admin: false }));
  assert.ok(viejo && nuevo);
  assert.deepEqual(listaParaSembrar([viejo, nuevo]), [
    { mail: "dani@taquion.com.ar", niveles: ["finanzas", "cuentas"] },
    { mail: "eli@taquion.com.ar", niveles: ["finanzas"] },
  ]);
});
