// Perfiles de /usuarios y el permiso propio de Cuentas.
import test from "node:test";
import assert from "node:assert/strict";
import { PROFILES, requiredAccess } from "../lib/access";
import { parseRecord } from "../lib/users";

const reg = (o: Record<string, unknown>) => JSON.stringify({ email: "a@taquion.com.ar", admin: false, createdAt: "", createdBy: "", updatedAt: "", updatedBy: "", ...o });

test("perfiles de alta: Finanzas, Cuentas, Medios/Ignite y Web", () => {
  assert.deepEqual(PROFILES.map((p) => p.label), ["Finanzas", "Cuentas", "Medios/Ignite", "Web"]);
  assert.deepEqual(PROFILES.find((p) => p.label === "Cuentas")?.pages, ["cuentas"]);
  assert.deepEqual(PROFILES.find((p) => p.label === "Web")?.pages, ["web"]);
});

test("Cuentas pide su propio permiso; Cortes y Equivalencias siguen con Finanzas", () => {
  for (const r of ["/cuentas", "/api/cuentas", "/api/cuentas/organico", "/api/cuentas/creatividades", "/api/cuentas/compartir"]) assert.equal(requiredAccess(r), "cuentas", r);
  for (const r of ["/", "/api/spend", "/cortes", "/equivalencias"]) assert.equal(requiredAccess(r), "finanzas", r);
});

test("registros viejos con Finanzas conservan Cuentas; los guardados desde ahora respetan la casilla", () => {
  assert.deepEqual(parseRecord(reg({ pages: ["finanzas"] }))?.pages, ["finanzas", "cuentas"]);
  assert.deepEqual(parseRecord(reg({ pages: ["web"] }))?.pages, ["web"]);
  assert.deepEqual(parseRecord(reg({ v: 2, pages: ["finanzas"] }))?.pages, ["finanzas"]);
  assert.deepEqual(parseRecord(reg({ v: 2, pages: ["cuentas"] }))?.pages, ["cuentas"]);
});
