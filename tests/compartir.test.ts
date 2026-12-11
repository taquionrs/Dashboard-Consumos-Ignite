// Links para clientes: el código, qué se puede compartir, qué sale hacia el cliente y qué rutas se abren sin login.
import test from "node:test";
import assert from "node:assert/strict";
import { cuentaCompartible, direccionDelLink, nuevoToken, paraElCliente, periodoValido, tokenValido, validarAlcance } from "../lib/compartirCore";
import { isPublicShare, requiredAccess } from "../lib/access";
import type { Creatividad } from "../lib/creatividades";

test("el código es largo, distinto cada vez y con la forma esperada", () => {
  const a = nuevoToken();
  const b = nuevoToken();
  assert.equal(a.length, 43);
  assert.ok(tokenValido(a));
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
});

test("un código mal formado se rechaza antes de tocar el almacenamiento", () => {
  for (const malo of ["", "abc", "a".repeat(42), "a".repeat(44), "../../etc/passwd" + "a".repeat(27), "a".repeat(42) + "*", undefined, null, 5]) assert.equal(tokenValido(malo), false, String(malo));
});

test("solo se comparten clientes que existen y cuentas de un solo cliente", () => {
  assert.equal(validarAlcance({ tipo: "cliente", id: "cortado-en-jarrito" }).ok, true);
  assert.equal(validarAlcance({ tipo: "cliente", id: "no-existe" }).ok, false);
  assert.equal(validarAlcance({ tipo: "cuenta", id: "" }).ok, false);
  // «TQN - Growing 2 - LC» (1669338306456901) reúne campañas de varios clientes: nunca por cuenta.
  assert.equal(cuentaCompartible("1669338306456901"), false);
  assert.equal(cuentaCompartible("act_1669338306456901"), false);
  const compartida = validarAlcance({ tipo: "cuenta", id: "1669338306456901" });
  assert.equal(compartida.ok, false);
  // Una cuenta que no es de ningún cliente de comunidades (o es toda de uno) sí se puede.
  assert.equal(cuentaCompartible("1083589044265428"), true);
  const propia = validarAlcance({ tipo: "cuenta", id: "act_1083589044265428" });
  assert.deepEqual(propia.ok && propia.alcance, { tipo: "cuenta", id: "1083589044265428" });
});

test("el cliente solo puede pedir los tres períodos fijos", () => {
  for (const p of ["month", "lastmonth", "28d"]) assert.ok(periodoValido(p));
  for (const p of ["custom", "7d", "today", "", "month; drop", undefined]) assert.equal(periodoValido(p), false, String(p));
});

test("hacia el cliente no salen ids ni nombres de cuenta", () => {
  const item: Creatividad = {
    accountId: "1669338306456901", accountName: "TQN - Growing 2 - LC", campaignId: "c1", campaignName: "TQN_META_ENJAMBRE", adsetId: "s1", adsetName: "Conjunto",
    adId: "a1", adName: "Anuncio", spend: 10, impressions: 100, clicks: 2, ctr: 2, cpc: 5, frecuencia: 1.2,
  };
  const [salida] = paraElCliente([item]);
  assert.equal(salida.accountId, "");
  assert.equal(salida.accountName, "");
  assert.equal(salida.campaignId, "");
  assert.equal(salida.adsetId, "");
  assert.equal(salida.adName, "Anuncio");
  assert.equal(salida.spend, 10);
});

test("la dirección del link no duplica barras", () => {
  const t = "a".repeat(43);
  assert.equal(direccionDelLink("https://pulso.example.com/", t), `https://pulso.example.com/compartido/${t}`);
});

test("sin login solo se abren las dos rutas del link, y nada más", () => {
  const t = "a".repeat(43);
  assert.equal(isPublicShare(`/compartido/${t}`), true);
  assert.equal(isPublicShare(`/api/compartido/${t}/creatividades`), true);
  for (const privada of ["/", "/cuentas", "/api/cuentas", "/api/cuentas/compartir", "/api/cuentas/creatividades", "/api/ads/creatividades", "/api/spend", "/compartido", "/compartidos/x", "/api/compartidoX/x", "/api/compartido", "/usuarios", "/api/users"]) {
    assert.equal(isPublicShare(privada), false, privada);
  }
});

test("administrar los links sigue pidiendo la página Finanzas", () => {
  assert.equal(requiredAccess("/api/cuentas/compartir"), "finanzas");
  assert.equal(requiredAccess("/api/cuentas/creatividades"), "finanzas");
});
