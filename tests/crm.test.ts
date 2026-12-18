// Pruebas de la Vista general (copia de lectura del CRM): lib/crmCore.ts, lib/crm.ts y las reglas de acceso de lib/access.ts. Correr: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { canAccess, homePath, requiredAccess, veVistaGeneral } from "../lib/access";
import { avisoDeEstado, CRM_NOT_CONFIGURED, fetchCrm, readCrmConfig } from "../lib/crm";
import {
  colorDeSemaforo, formatoPorcentaje, holdRate, hookRate, numeroONull, parseEmbudo, parseEventos, parseRespuestaCrm, parseSemaforo, parseVideo,
  rangoDePeriodo, validarRango,
} from "../lib/crmCore";

// --- acceso ---

test("Vista general: todo perfil la ve menos el que SOLO tiene Finanzas", () => {
  assert.equal(veVistaGeneral({ pages: ["finanzas"], admin: false }), false);
  assert.equal(veVistaGeneral({ pages: ["finanzas"], admin: true }), false);
  assert.equal(veVistaGeneral({ pages: ["finanzas", "cuentas"], admin: false }), true); // Finanzas + otras páginas
  assert.equal(veVistaGeneral({ pages: ["campanas", "alertas"], admin: false }), true);
  assert.equal(veVistaGeneral({ pages: ["web"], admin: false }), true);
  assert.equal(veVistaGeneral({ pages: ["cuentas"], admin: false }), true);
  assert.equal(veVistaGeneral({ pages: [], admin: true }), true); // administrador sin páginas
  assert.equal(veVistaGeneral({ pages: [], admin: false }), false); // sin acceso a Pulso
});

test("Vista general: pantalla de inicio de todos, menos Finanzas que entra a su panel", () => {
  assert.equal(homePath({ pages: ["campanas"], admin: false }), "/crm");
  assert.equal(homePath({ pages: ["finanzas", "web"], admin: false }), "/crm");
  assert.equal(homePath({ pages: [], admin: true }), "/crm");
  assert.equal(homePath({ pages: ["finanzas"], admin: false }), "/");
  assert.equal(homePath({ pages: [], admin: false }), null);
});

test("Vista general: /crm y su ruta de datos exigen la regla propia, y el perfil Finanzas queda afuera (por URL también)", () => {
  assert.equal(requiredAccess("/crm"), "vista-general");
  assert.equal(requiredAccess("/api/crm-vista-general"), "vista-general");
  const finanzas = { pages: ["finanzas" as const], admin: false };
  assert.equal(canAccess(finanzas, requiredAccess("/crm")), false);
  assert.equal(canAccess(finanzas, requiredAccess("/api/crm-vista-general")), false);
  const medios = { pages: ["campanas" as const], admin: false };
  assert.equal(canAccess(medios, requiredAccess("/crm")), true);
  assert.equal(canAccess(medios, requiredAccess("/api/crm-vista-general")), true);
  // Lo de siempre no cambia.
  assert.equal(requiredAccess("/"), "finanzas");
  assert.equal(requiredAccess("/medios"), "campanas");
});

// --- períodos y rangos ---

test("períodos: hoy, 7 y 30 días terminan hoy", () => {
  assert.deepEqual(rangoDePeriodo("hoy", "2026-12-18"), { desde: "2026-12-18", hasta: "2026-12-18" });
  assert.deepEqual(rangoDePeriodo("7d", "2026-12-18"), { desde: "2026-12-12", hasta: "2026-12-18" });
  assert.deepEqual(rangoDePeriodo("30d", "2026-12-18"), { desde: "2026-11-19", hasta: "2026-12-18" });
  assert.deepEqual(rangoDePeriodo("propio", "2026-12-18", { desde: "2026-12-01", hasta: "2026-12-05" }), { desde: "2026-12-01", hasta: "2026-12-05" });
});

test("rango: fechas válidas, en orden y de hasta un año", () => {
  assert.equal(validarRango("2026-12-01", "2026-12-18").ok, true);
  assert.equal(validarRango("2026-12-18", "2026-12-01").ok, false);
  assert.equal(validarRango("2026-02-30", "2026-03-01").ok, false);
  assert.equal(validarRango("18/12/2026", "2026-12-18").ok, false);
  assert.equal(validarRango("2025-01-01", "2026-12-18").ok, false);
  assert.equal(validarRango(undefined, "2026-12-18").ok, false);
});

// --- Hook y Hold ---

test("Hook y Hold: se calculan con las columnas del CRM y sin dato nunca valen 0", () => {
  assert.equal(hookRate(300, 1000), 0.3);
  assert.equal(holdRate(60, 300), 0.2);
  assert.equal(hookRate(null, 1000), null);
  assert.equal(hookRate(300, null), null);
  assert.equal(hookRate(300, 0), null);
  assert.equal(holdRate(null, 300), null);
  assert.equal(holdRate(60, 0), null);
  assert.equal(hookRate(0, 1000), 0); // un cero real sí es 0
  assert.equal(formatoPorcentaje(null), "—");
  assert.match(formatoPorcentaje(0.3), /^30,0\s?%$/);
  assert.equal(numeroONull(null), null);
  assert.equal(numeroONull(""), null);
  assert.equal(numeroONull("12"), 12);
  assert.equal(numeroONull("abc"), null);
});

// --- lectura de las respuestas ---

test("respuesta del CRM: pide timestamp_update, ultimo_dia_meta y datos", () => {
  const r = parseRespuestaCrm({ timestamp_update: "2026-12-18T10:00:00Z", ultimo_dia_meta: "2026-12-17", datos: [{ a: 1 }] });
  assert.equal(r?.ultimoDiaMeta, "2026-12-17");
  assert.equal(r?.datos.length, 1);
  assert.equal(parseRespuestaCrm({ datos: "no" }), null);
  assert.equal(parseRespuestaCrm(null), null);
  assert.equal(parseRespuestaCrm({ ultimo_dia_meta: "mal", datos: [] })?.ultimoDiaMeta, null);
});

test("semáforo: color por alertas y filas inválidas descartadas", () => {
  const f = parseSemaforo([
    { slug: "el-enjambre", nombre: "El Enjambre", rojas: 2, amarillas: 1, otras: 0, principal: "Falta cargar miembros", ultimo_dia_meta: "2026-12-17" },
    { slug: "Mal Slug", nombre: "x" },
    { slug: "la-escapada", nombre: "La Escapada", rojas: 0, amarillas: 3 },
    { slug: "cortado", nombre: "Cortado" },
  ]);
  assert.deepEqual(f.map((c) => c.slug), ["el-enjambre", "la-escapada", "cortado"]);
  assert.deepEqual(f.map(colorDeSemaforo), ["rojo", "amarillo", "verde"]);
  assert.equal(f[0].principal, "Falta cargar miembros");
  assert.equal(f[2].principal, null);
});

test("video: Hook y Hold vienen calculados; lo que Meta no informó queda vacío, no en 0", () => {
  const [a, b] = parseVideo([
    { ad_id: "1", ad_nombre: "Reel A", comunidad: "Norte", inversion: "1500.5", impresiones: 10000, conversaciones: 12, imp_con_video: 10000, reproducciones_3s: 3000, thruplays: 600 },
    { ad_id: "2", ad_nombre: "Estático", impresiones: 5000, imp_con_video: 0, reproducciones_3s: null, thruplays: null },
    { ad_nombre: "sin id" },
  ]);
  assert.equal(a.hook, 0.3);
  assert.equal(a.hold, 0.2);
  assert.equal(a.inversion, 1500.5);
  assert.equal(b.hook, null);
  assert.equal(b.hold, null);
  assert.equal(b.conversaciones, null);
});

test("embudo y eventos: en orden y sin filas vacías", () => {
  const e = parseEmbudo([{ orden: 2, etiqueta: "Formularios", fuente: "Landings", valor: 40 }, { orden: 1, etiqueta: "Visitas", fuente: "Landings", valor: 400, nota: "sin robots" }, { etiqueta: "" }]);
  assert.deepEqual(e.map((p) => p.etiqueta), ["Visitas", "Formularios"]);
  assert.equal(e[0].nota, "sin robots");
  const ev = parseEventos([{ landing: "enjambre", evento: "whatsapp_click", destino: "grupo", eventos: 9, visitantes: 7 }, { landing: "x" }]);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].visitantes, 7);
});

// --- conexión ---

const TOKEN = "tok_secreto_de_prueba_123";
const conEntorno = async (vars: Record<string, string | undefined>, fn: () => Promise<void>) => {
  const antes = { url: process.env.CRM_PULSO_URL, token: process.env.CRM_PULSO_TOKEN };
  process.env.CRM_PULSO_URL = vars.url as string;
  process.env.CRM_PULSO_TOKEN = vars.token as string;
  if (vars.url === undefined) delete process.env.CRM_PULSO_URL;
  if (vars.token === undefined) delete process.env.CRM_PULSO_TOKEN;
  try { await fn(); } finally {
    if (antes.url === undefined) delete process.env.CRM_PULSO_URL; else process.env.CRM_PULSO_URL = antes.url;
    if (antes.token === undefined) delete process.env.CRM_PULSO_TOKEN; else process.env.CRM_PULSO_TOKEN = antes.token;
  }
};
const respuesta = (status: number, body: unknown = {}) => async () => new Response(JSON.stringify(body), { status });

test("conexión: sin variables o con una dirección que no es https, avisa en vez de fallar", async () => {
  await conEntorno({ url: undefined, token: undefined }, async () => {
    assert.equal(readCrmConfig(), null);
    const r = await fetchCrm("semaforo", {});
    assert.equal(r.data, null);
    assert.equal(r.warning, CRM_NOT_CONFIGURED);
  });
  await conEntorno({ url: "http://inseguro.example/pulso-lectura", token: TOKEN }, async () => assert.equal(readCrmConfig(), null));
});

test("conexión: manda el token por Authorization y los parámetros en la dirección", async () => {
  await conEntorno({ url: "https://crm.example.co/functions/v1/pulso-lectura/", token: TOKEN }, async () => {
    let visto: { url: string; auth: string } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      visto = { url: String(url), auth: String((init.headers as Record<string, string>).Authorization) };
      return new Response(JSON.stringify({ timestamp_update: "2026-12-18T10:00:00Z", ultimo_dia_meta: "2026-12-17", datos: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await fetchCrm("video", { cliente: "el-enjambre", desde: "2026-12-01", hasta: "2026-12-07", comunidad: undefined }, fake);
    assert.ok(r.data);
    assert.equal(visto!.auth, `Bearer ${TOKEN}`);
    const u = new URL(visto!.url);
    assert.equal(u.searchParams.get("recurso"), "video");
    assert.equal(u.searchParams.get("cliente"), "el-enjambre");
    assert.equal(u.searchParams.has("comunidad"), false);
    assert.equal(u.pathname, "/functions/v1/pulso-lectura");
  });
});

test("conexión: cada falla del CRM tiene su aviso y ninguno incluye el token", async () => {
  await conEntorno({ url: "https://crm.example.co/fn", token: TOKEN }, async () => {
    for (const status of [400, 401, 404, 429, 500, 503]) {
      const r = await fetchCrm("semaforo", {}, respuesta(status) as unknown as typeof fetch);
      assert.equal(r.data, null);
      assert.equal(r.warning, avisoDeEstado(status));
      assert.ok(!String(r.warning).includes(TOKEN));
    }
    const rota = await fetchCrm("semaforo", {}, respuesta(200, { sin: "forma" }) as unknown as typeof fetch);
    assert.match(String(rota.warning), /forma esperada/);
    const caida = await fetchCrm("semaforo", {}, (async () => { throw new Error(`fallo conectando con Bearer ${TOKEN}`); }) as unknown as typeof fetch);
    assert.match(String(caida.warning), /No se pudo contactar al CRM/);
    assert.ok(!String(caida.warning).includes(TOKEN));
  });
});

test("conexión: http solo se acepta hacia esta misma computadora (pruebas locales)", async () => {
  await conEntorno({ url: "http://localhost:4010/", token: TOKEN }, async () => assert.equal(readCrmConfig()?.url, "http://localhost:4010"));
  await conEntorno({ url: "http://127.0.0.1:4010/x", token: TOKEN }, async () => assert.ok(readCrmConfig()));
  await conEntorno({ url: "http://localhost.evil.example/x", token: TOKEN }, async () => assert.equal(readCrmConfig(), null));
});
