// Aviso de cambio de acceso (lib/avisoAcceso.ts). Correr: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { actualizarMemoria, leerMemoria } from "../lib/avisoAcceso";
import { MEDIOS_PAGES } from "../lib/access";

test("la primera vez no avisa; lo guardado roto se ignora", () => {
  assert.equal(actualizarMemoria(null, { pages: ["web"], admin: false }, "2026-12-24").cambio, undefined);
  assert.equal(leerMemoria("no es json"), null);
  assert.equal(leerMemoria(null), null);
});

test("dice qué se sumó y qué se quitó, con Medios entero o por pantalla", () => {
  const antes = { pages: ["web" as const], admin: false };
  const m = actualizarMemoria(antes, { pages: [...MEDIOS_PAGES], admin: false }, "2026-12-24");
  assert.deepEqual(m.cambio, { fecha: "2026-12-24", sumadas: ["Medios"], quitadas: ["Web"], visto: false });
  const parcial = actualizarMemoria(antes, { pages: ["web", "campanas"], admin: true }, "2026-12-24");
  assert.deepEqual(parcial.cambio!.sumadas, ["Medios (Campañas)", "Usuarios"]);
});

test("el aviso queda 14 días y después se va", () => {
  const m = actualizarMemoria({ pages: ["web"], admin: false }, { pages: ["web", "cuentas"], admin: false }, "2026-12-01");
  const igual = { pages: m.pages, admin: false };
  assert.ok(actualizarMemoria(m, igual, "2026-12-15").cambio);
  assert.equal(actualizarMemoria(m, igual, "2026-12-16").cambio, undefined);
});
