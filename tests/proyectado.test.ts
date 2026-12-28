import test from "node:test";
import assert from "node:assert/strict";
import { armarProyectado, mesesElegibles } from "../lib/proyectadoCore";
import { canAccess, requiredAccess } from "../lib/access";

const fila = (cliente: string, plataforma: string, cuenta: string, campana: string, presupuesto: number) => ({ cliente, plataforma, cuenta, campana, presupuesto });
const gasto = (accountId: string, campaignName: string, spend: number, plataforma = "meta") => ({ accountId, campaignName, spend, plataforma });

test("suma por cliente y plataforma; la fila de cuenta se ignora si hay campañas", () => {
  const r = armarProyectado(
    [fila("La Escapada", "meta", "1", "A", 100), fila("La Escapada", "google", "22-2", "B", 50), fila("La Escapada", "meta", "1", "", 999)],
    [gasto("1", " a ", 40), gasto("222", "B", 10, "google")],
  );
  const c = r.clientes[0];
  assert.equal(c.proyectado, 150);
  assert.equal(c.gastado, 50);
  assert.deepEqual(c.porPlataforma.meta, { proyectado: 100, gastado: 40 });
  assert.deepEqual(c.porPlataforma.google, { proyectado: 50, gastado: 10 });
});

test("el gasto fuera de la hoja va al único cliente de la cuenta; si la comparten varios queda sin asignar", () => {
  const r = armarProyectado(
    [fila("Uno", "meta", "1", "A", 100), fila("Dos", "meta", "2", "B", 100), fila("Tres", "meta", "2", "C", 100), fila("Cuatro", "meta", "3", "", 80)],
    [gasto("1", "nueva", 5), gasto("2", "otra", 7), gasto("9", "ajena", 3), gasto("3", "x", 20), gasto("1", "sin gasto", 0)],
  );
  const por = (n: string) => r.clientes.find((c) => c.nombre === n)!;
  assert.equal(por("Uno").gastado, 5);
  assert.equal(por("Cuatro").gastado, 20);
  assert.equal(por("Cuatro").campanas.length, 1);
  assert.equal(por("Dos").gastado + por("Tres").gastado, 0);
  assert.deepEqual(r.sinAsignar.map((s) => s.gastado), [7, 3]);
});

test("meses elegibles y permisos", () => {
  assert.deepEqual(mesesElegibles("2026-12-28").slice(0, 3), ["2027-01", "2026-12", "2026-11"]);
  for (const ruta of ["/proyectado", "/api/proyectado"]) {
    const pide = requiredAccess(ruta);
    assert.equal(canAccess({ pages: ["finanzas"], admin: false }, pide), true);
    assert.equal(canAccess({ pages: ["campanas"], admin: false }, pide), true);
    assert.equal(canAccess({ pages: ["web"], admin: false }, pide), false);
    assert.equal(canAccess({ pages: ["cuentas"], admin: false }, pide), false);
  }
});
