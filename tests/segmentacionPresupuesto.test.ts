import test from "node:test";
import assert from "node:assert/strict";
import { agruparSegmentacion, aplicarPresupuestos } from "../lib/segmentacion";
import { armarFilas, calcularEjecucion, primerosConjuntos, proyectadoDelPeriodo, resolverPresupuesto } from "../lib/segmentacionPresupuesto";

test("el presupuesto de la campaña manda; si no tiene, el del conjunto; los diarios y el total del conjunto vienen en centavos", () => {
  assert.deepEqual(resolverPresupuesto({ campaignDaily: "500000", adsetDaily: "100000" }), { nivel: "campaña", tipo: "diario", monto: 5000 });
  // el total de la campaña viene en pesos (unidad principal), no en centavos
  assert.deepEqual(resolverPresupuesto({ campaignLifetime: "250000" }), { nivel: "campaña", tipo: "total", monto: 250000 });
  assert.deepEqual(resolverPresupuesto({ campaignDaily: 0, campaignLifetime: 0, adsetDaily: "150000" }), { nivel: "conjunto", tipo: "diario", monto: 1500 });
  assert.deepEqual(resolverPresupuesto({ adsetLifetime: "30000000" }), { nivel: "conjunto", tipo: "total", monto: 300000 });
  assert.equal(resolverPresupuesto({}), null);
  assert.equal(resolverPresupuesto({ campaignDaily: "abc", adsetDaily: -5 }), null, "un valor ilegible nunca se vuelve 0 ni un presupuesto inventado");
});

test("proyectado del período: el diario por los días; el total, tal cual", () => {
  assert.equal(proyectadoDelPeriodo({ nivel: "conjunto", tipo: "diario", monto: 1000 }, 7), 7000);
  assert.equal(proyectadoDelPeriodo({ nivel: "campaña", tipo: "total", monto: 90000 }, 7), 90000);
});

test("ritmo igual que Finanzas: más de 110 % sobre-ritmo, menos de 85 % bajo-ritmo, y «se pasó» al superar el proyectado", () => {
  const e = calcularEjecucion(10000, 5000, 15, 30)!; // lleva 50 % a mitad de período
  assert.equal(e.estado, "en-ritmo");
  assert.equal(e.consumidoPct, 50);
  assert.equal(e.idealPct, 50);
  assert.equal(e.remanente, 5000);
  assert.equal(calcularEjecucion(10000, 7000, 15, 30)!.estado, "sobre-ritmo");
  assert.equal(calcularEjecucion(10000, 3000, 15, 30)!.estado, "bajo-ritmo");
  const pasado = calcularEjecucion(10000, 12000, 30, 30)!;
  assert.equal(pasado.estado, "excedido");
  assert.equal(pasado.remanente, -2000);
  assert.equal(calcularEjecucion(0, 500, 1, 1), null, "sin proyectado no hay ritmo que calcular");
});

const fila = (adset: string, camp: string, gasto: number, extra: Record<string, unknown> = {}) => ({ account_id: "1", account_name: "A", campaign_id: camp, campaign: "Camp " + camp, adset_id: adset, adset_name: "Set " + adset, spend: gasto, impressions: 10, ad_effective_status: "ACTIVE", ...extra });

test("aplicarPresupuestos toma, por conjunto, el valor del día más reciente que informó presupuesto", () => {
  const items = agruparSegmentacion([fila("s1", "c1", 100), fila("s2", "c1", 50), fila("s3", "c2", 10)]);
  const conPresupuesto = aplicarPresupuestos(items, [
    { account_id: "1", adset_id: "s1", date: "2026-12-10", campaign_daily_budget: "100000" },
    { account_id: "1", adset_id: "s1", date: "2026-12-12", campaign_daily_budget: "200000" },
    { account_id: "1", adset_id: "s1", date: "2026-12-13", campaign_daily_budget: "0" }, // sin dato ese día: no pisa el anterior
    { account_id: "1", adset_id: "s2", date: "2026-12-12", adset_daily_budget: "50000" },
  ]);
  const por = Object.fromEntries(conPresupuesto.map((c) => [c.adsetId, c.presupuesto]));
  assert.deepEqual(por.s1, { nivel: "campaña", tipo: "diario", monto: 2000 });
  assert.deepEqual(por.s2, { nivel: "conjunto", tipo: "diario", monto: 500 });
  assert.equal(por.s3, undefined);
});

test("campaña con presupuesto propio: una línea de campaña con TODO su gasto y sus conjuntos juntos; el proyectado no se repite", () => {
  const items = aplicarPresupuestos(agruparSegmentacion([fila("s1", "c1", 100), fila("s9", "c2", 80), fila("s2", "c1", 50)]), [
    { account_id: "1", adset_id: "s1", date: "2026-12-12", campaign_lifetime_budget: "9000" },
    { account_id: "1", adset_id: "s2", date: "2026-12-12", campaign_lifetime_budget: "9000" },
    { account_id: "1", adset_id: "s9", date: "2026-12-12", adset_daily_budget: "10000" },
  ]);
  const filas = armarFilas(items, items);
  assert.deepEqual(filas.map((f) => (f.tipo === "campana" ? "C:" + f.campaignId : "S:" + f.c.adsetId)), ["C:c1", "S:s1", "S:s2", "S:s9"]);
  const camp = filas[0];
  assert.ok(camp.tipo === "campana");
  assert.equal(camp.gasto, 150);
  assert.equal(camp.conjuntos, 2);
});

test("con «Solo con actividad» el gasto de la campaña sigue contando todos sus conjuntos; el recorte no deja una campaña sin conjuntos", () => {
  const todos = aplicarPresupuestos(agruparSegmentacion([fila("s1", "c1", 100), fila("s2", "c1", 50)]), [
    { account_id: "1", adset_id: "s1", date: "2026-12-12", campaign_daily_budget: "100000" },
    { account_id: "1", adset_id: "s2", date: "2026-12-12", campaign_daily_budget: "100000" },
  ]);
  const visibles = todos.filter((c) => c.adsetId === "s1");
  const filas = armarFilas(visibles, todos);
  assert.ok(filas[0].tipo === "campana" && filas[0].gasto === 150);
  assert.equal(primerosConjuntos(filas, 0).length, 0);
  assert.equal(primerosConjuntos(filas, 1).length, 2);
});
