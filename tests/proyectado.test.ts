import test from "node:test";
import assert from "node:assert/strict";
import { armarProyectado, armarSemana, armarSeguidores, cuentaDe, diasCerrados, deHojaAnual, mesesElegibles, semanasCerradas } from "../lib/proyectadoCore";
import { canAccess, requiredAccess } from "../lib/access";

const fila = (cliente: string, plataforma: string, cuenta: string, campana: string, presupuesto: number) => ({ cliente, plataforma, cuenta, campana, presupuesto });
const gasto = (accountId: string, accountName: string, campaignName: string, spend: number, plataforma = "meta") => ({ accountId, accountName, campaignName, spend, plataforma });

test("de quién es una campaña: la comunidad del nombre; si no, la cuenta", () => {
  assert.equal(cuentaDe("TQN_AON_META_CON_INTE_MANUAL_CORTADO_EN_JARRITO", "TQN - Growing 2 - LC"), "Cortado en Jarrito");
  assert.equal(cuentaDe("TQN_AWARENESS_MANUAL_ESCAPADA_PAÍS", "La Escapada - Taquion"), "La Escapada");
  assert.equal(cuentaDe("sin pista", "La Escapada - Taquion"), "La Escapada");
  assert.equal(cuentaDe("EPA_DIC", "Froneri Arg"), "Froneri Arg");
});

test("suma por cuenta y plataforma; la fila de cuenta se ignora si hay campañas", () => {
  const r = armarProyectado(
    [fila("x", "meta", "1", "TQN_ENJAMBRE", 100), fila("x", "google", "22-2", "B", 50), fila("x", "meta", "1", "", 999)],
    [gasto("1", "Growing", " tqn_enjambre ", 40), gasto("222", "Otra", "B", 10, "google"), gasto("1", "Growing", "suelta", 5)],
  );
  const por = (n: string) => r.clientes.find((c) => c.nombre === n)!;
  assert.deepEqual(por("El Enjambre").porPlataforma.meta, { proyectado: 100, gastado: 40 });
  assert.deepEqual(por("Otra").porPlataforma.google, { proyectado: 50, gastado: 10 });
  assert.equal(por("Growing").gastado, 5);
  assert.equal(r.clientes.length, 3);
});

test("sin hoja, el gasto igual queda por cuenta; la fila de cuenta absorbe sus campañas", () => {
  const sinHoja = armarProyectado([], [gasto("1", "Froneri Arg", "A", 7)]);
  assert.deepEqual([sinHoja.clientes[0].nombre, sinHoja.clientes[0].gastado], ["Froneri Arg", 7]);
  const r = armarProyectado([fila("Froneri Arg", "meta", "3", "", 80)], [gasto("3", "Froneri Arg", "x", 20)]);
  assert.equal(r.clientes[0].campanas.length, 1);
  assert.equal(r.clientes[0].gastado, 20);
});

test("semana cerrada contra la anterior", () => {
  assert.deepEqual(semanasCerradas("2026-12-28").slice(0, 2), ["2026-12-21", "2026-12-14"]);
  assert.equal(semanasCerradas("2026-12-27")[0], "2026-12-14");
  const dia = (date: string, spend: number) => ({ plataforma: "meta", accountId: "1", accountName: "C", campaignName: "A", date, spend, impressions: 10, clicks: 1 });
  const filas = [dia("2026-12-13", 999), dia("2026-12-14", 5), dia("2026-12-20", 5), dia("2026-12-21", 30), dia("2026-12-27", 10), dia("2026-12-28", 999)];
  const [c] = armarSemana(filas, [{ accountId: "1", campaignName: "a", semana: "actual", cantidad: 4 }], "2026-12-21");
  assert.equal(c.actual.inversion, 40);
  assert.equal(c.anterior.inversion, 10);
  assert.equal(c.actual.seguidores, 4);
  assert.equal(c.anterior.seguidores, 0);
  assert.equal(armarSemana(filas, null, "2026-12-21")[0].actual.seguidores, null);
});

test("meses elegibles y permisos", () => {
  assert.deepEqual(mesesElegibles("2026-12-28").slice(0, 3), ["2026-12", "2026-11", "2026-10"]); // nunca un mes futuro
  for (const ruta of ["/proyectado", "/api/proyectado", "/api/proyectado/semana"]) {
    const pide = requiredAccess(ruta);
    assert.equal(canAccess({ pages: ["finanzas"], admin: false }, pide), true);
    assert.equal(canAccess({ pages: ["campanas"], admin: false }, pide), true);
    assert.equal(canAccess({ pages: ["web"], admin: false }, pide), false);
  }
});

test("seguidores: total, ganados en la semana y en la anterior, por cuenta reconocida", () => {
  const c = (accountId: string, nombre: string, seguidores: number | null, seguidoresNuevos: number | null) => ({ plataforma: "instagram", accountId, nombre, seguidores, seguidoresNuevos });
  const r = armarSeguidores([c("1", "cortadoenjarrito", 5000, 120), c("2", "otra.marca", null, null)], [c("1", "cortadoenjarrito", 4900, 80)]);
  assert.deepEqual(r[0], { clienteId: "cortadoenjarrito", red: "instagram", nombre: "cortadoenjarrito", total: 5000, nuevos: 120, antes: 80 });
  assert.equal(r[1].total, null);
  assert.equal(r[1].antes, null);
  assert.equal(requiredAccess("/api/proyectado/seguidores") !== null, true);
});

test("hoja anual: filas por cliente y plataforma, sin cuenta publicitaria", () => {
  const r = (cliente: string, plataforma: string, presupuesto: number, mes = "2027-01") => ({ cliente, plataforma, mes, presupuesto });
  const h = deHojaAnual([r("Enjambre", "meta", 10), r("Cortado en jarrito", "meta", 30), r("Cortado en jarrito", "tiktok", 5), r("Enfoque Federal", "google", 7), r("TQN - Growing 2 - LC", "meta", 50), r("Enjambre", "meta", 99, "2027-02")], "2027-01");
  assert.deepEqual(h.nombres, ["El Enjambre", "Cortado en Jarrito", "Enfoque Federal", "TQN - Growing 2 - LC"]);
  const c = armarProyectado(h.filas, [
    gasto("1", "TQN - LC", "ENFOQUE FEDERAL | SEARCH | TQN", 3, "google"),
    gasto("2", "TQN - Growing 2 - LC", "OTRA_COSA", 4),
    gasto("2", "TQN - Growing 2 - LC", "X_CORTADO_EN_JARRITO", 2),
  ]).clientes;
  const por = (n: string) => c.find((x) => x.nombre === n)!;
  assert.deepEqual([por("Cortado en Jarrito").proyectado, por("Cortado en Jarrito").gastado], [35, 2]);
  assert.deepEqual([por("Enfoque Federal").proyectado, por("Enfoque Federal").gastado], [7, 3]);
  assert.deepEqual([por("TQN - Growing 2 - LC").proyectado, por("TQN - Growing 2 - LC").gastado], [50, 4]);
  assert.equal(por("El Enjambre").proyectado, 10);
});

test("un día contra el mismo de la semana anterior", () => {
  assert.deepEqual(diasCerrados("2026-12-29").slice(0, 2), ["2026-12-28", "2026-12-27"]);
  const f = (date: string, spend: number) => ({ plataforma: "meta", accountId: "1", accountName: "Cuenta", campaignName: "a", date, spend, impressions: 1, clicks: 1 });
  const [c] = armarSemana([f("2026-12-28", 10), f("2026-12-27", 99), f("2026-12-22", 99), f("2026-12-21", 4)], null, "2026-12-28", 1);
  assert.deepEqual([c.actual.inversion, c.anterior.inversion], [10, 4]);
});
