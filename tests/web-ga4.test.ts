import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { ga4Resumen, ga4Configurado, clarityUrl, propiedadGa4 } from "../lib/web/ga4";
import { EQUIVALENCIAS_GA4 } from "../lib/web/equivalenciasGa4";
import { etiquetaEvento } from "../lib/web/etiquetas";

const VARS = ["GA4_PROPERTY_ID", "GA4_PROPIEDADES", "GA4_SERVICE_ACCOUNT_EMAIL", "GA4_SERVICE_ACCOUNT_KEY", "CLARITY_PROYECTOS"] as const;
async function conEntorno(v: Partial<Record<(typeof VARS)[number], string>>, fn: () => Promise<void>) {
  const antes = Object.fromEntries(VARS.map((k) => [k, process.env[k]]));
  const f = globalThis.fetch;
  for (const k of VARS) { if (v[k] === undefined) delete process.env[k]; else process.env[k] = v[k]; }
  try { await fn(); } finally {
    globalThis.fetch = f;
    for (const k of VARS) { if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; }
  }
}

test("equivalencias: cada par tiene etiqueta propia y no hay repetidos", () => {
  const propios = EQUIVALENCIAS_GA4.map((e) => e.propio);
  assert.equal(new Set(propios).size, propios.length);
  for (const e of EQUIVALENCIAS_GA4) assert.notEqual(etiquetaEvento(e.propio), e.propio, `falta etiqueta de ${e.propio}`);
  assert.deepEqual(EQUIVALENCIAS_GA4.filter((e) => e.propio !== e.ga4).map((e) => [e.propio, e.ga4]), [["pageview", "landing_view"], ["scroll", "scroll_depth"], ["click", "link_click"]]);
});

test("sin credenciales: sin_configurar y no llama a nadie", () => conEntorno({}, async () => {
  let llamadas = 0;
  globalThis.fetch = (async () => { llamadas++; return new Response("{}"); }) as typeof fetch;
  assert.equal(ga4Configurado(), false);
  assert.deepEqual(await ga4Resumen("a.example", 30, false), { estado: "sin_configurar" });
  assert.equal(llamadas, 0);
}));

test("con credenciales: arma el resumen, filtra EE. UU. y el dominio", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  return conEntorno({ GA4_PROPERTY_ID: "123", GA4_SERVICE_ACCOUNT_EMAIL: "lector@x.iam.gserviceaccount.com", GA4_SERVICE_ACCOUNT_KEY: privateKey.replace(/\n/g, "\\n") }, async () => {
    let pedido: any = null;
    globalThis.fetch = (async (u: any, init: any) => {
      if (String(u).includes("oauth2")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      pedido = { url: String(u), auth: init.headers.Authorization, body: JSON.parse(init.body) };
      const r = (rows: any[]) => ({ rows });
      return new Response(JSON.stringify({ reports: [
        r([{ metricValues: [{ value: "10" }, { value: "12" }, { value: "7" }, { value: "300" }] }]),
        r([{ dimensionValues: [{ value: "landing_view" }], metricValues: [{ value: "40" }] }]),
        r([{ dimensionValues: [{ value: "Paid Social" }], metricValues: [{ value: "9" }] }]),
        r([{ dimensionValues: [{ value: "20261219" }], metricValues: [{ value: "1" }] }]),
      ] }));
    }) as typeof fetch;
    const g = await ga4Resumen("sitio-prueba.example", 30, false);
    assert.equal(g.estado, "ok");
    if (g.estado !== "ok") return;
    assert.equal(g.datos.usuarios, 10);
    assert.equal(g.datos.tiempoMedio, 30);
    assert.equal(g.datos.eventos.landing_view, 40);
    assert.equal(g.datos.ultimoDato, "19/12/2026");
    assert.match(pedido.url, /properties\/123:batchRunReports$/);
    assert.equal(pedido.auth, "Bearer t");
    const filtros = pedido.body.requests[0].dimensionFilter.andGroup.expressions;
    assert.equal(filtros[0].filter.stringFilter.value, "sitio-prueba.example");
    assert.equal(filtros.length, 2);
    const conRobots = await ga4Resumen("sitio-prueba.example", 30, true);
    assert.equal(conRobots.estado, "ok");
    assert.equal(pedido.body.requests[0].dimensionFilter.andGroup.expressions.length, 1);
  });
});

test("propiedad por cliente: la propia manda, y sin figurar usa la general", () => conEntorno({ GA4_PROPERTY_ID: "1", GA4_PROPIEDADES: "la-escapada=22, cortado-home=33,el-enjambre=<mal>" }, async () => {
  assert.equal(propiedadGa4("la-escapada"), "22");
  assert.equal(propiedadGa4("cortado-home"), "33");
  assert.equal(propiedadGa4("el-enjambre"), "1");
  assert.equal(propiedadGa4("otra"), "1");
}));

test("cada landing consulta su propiedad", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  return conEntorno({ GA4_PROPIEDADES: "la-escapada=22,el-enjambre=33", GA4_SERVICE_ACCOUNT_EMAIL: "a@b", GA4_SERVICE_ACCOUNT_KEY: privateKey }, async () => {
    const pedidas: string[] = [];
    globalThis.fetch = (async (u: any) => {
      if (String(u).includes("oauth2")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      pedidas.push(String(u).match(/properties\/(\d+)/)![1]);
      return new Response(JSON.stringify({ reports: [{}, {}, {}, {}] }));
    }) as typeof fetch;
    await ga4Resumen("uno.example", 30, false, "la-escapada");
    await ga4Resumen("uno.example", 30, false, "el-enjambre");
    assert.deepEqual(pedidas, ["22", "33"]);
    assert.equal(ga4Configurado("sin-propiedad"), false);
  });
});

test("si GA4 falla, devuelve error y no lanza", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  return conEntorno({ GA4_PROPERTY_ID: "1", GA4_SERVICE_ACCOUNT_EMAIL: "a@b", GA4_SERVICE_ACCOUNT_KEY: privateKey }, async () => {
    globalThis.fetch = (async () => new Response("no", { status: 403 })) as typeof fetch;
    const g = await ga4Resumen("falla.example", 7, false);
    assert.equal(g.estado, "error");
  });
});

test("Clarity: enlace solo si el ID es válido", () => conEntorno({ CLARITY_PROYECTOS: "la-escapada=abc123xyz, el-enjambre=<mal>" }, async () => {
  assert.equal(clarityUrl("la-escapada"), "https://clarity.microsoft.com/projects/view/abc123xyz/dashboard");
  assert.equal(clarityUrl("el-enjambre"), null);
  assert.equal(clarityUrl("otra"), null);
}));
