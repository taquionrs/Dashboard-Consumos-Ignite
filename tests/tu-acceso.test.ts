import { test } from "node:test";
import assert from "node:assert/strict";
import { MEDIOS_PAGES, PAGE_KEYS } from "../lib/access";
import { nombreSinAcceso, resumenAcceso, textoPedido } from "../lib/tuAcceso";

test("un perfil entero se nombra por su perfil", () => {
  const r = resumenAcceso({ pages: MEDIOS_PAGES, admin: false });
  assert.equal(r.nivel, "Medios/Ignite");
  assert.equal(r.explica, "Ves 4 de 7 secciones.");
  assert.ok(r.incluye.includes("Vista general"));
  assert.deepEqual(r.faltan.map((f) => f.key), ["finanzas", "cuentas", "web"]);
});

test("Solo Finanzas no incluye la Vista general", () => {
  const r = resumenAcceso({ pages: ["finanzas"], admin: false });
  assert.equal(r.nivel, "Finanzas");
  assert.ok(!r.incluye.includes("Vista general"));
  assert.ok(r.incluye.includes("Cortes y Equivalencias"));
});

test("administrador, completo, combinado y personalizado", () => {
  assert.equal(resumenAcceso({ pages: PAGE_KEYS, admin: true }).nivel, "Administrador");
  assert.ok(resumenAcceso({ pages: PAGE_KEYS, admin: true }).incluye.includes("Usuarios"));
  assert.equal(resumenAcceso({ pages: PAGE_KEYS, admin: false }).nivel, "Acceso completo");
  assert.equal(resumenAcceso({ pages: ["cuentas", "web"], admin: false }).nivel, "Varios perfiles");
  assert.equal(resumenAcceso({ pages: ["campanas", "web"], admin: false }).nivel, "Acceso personalizado");
});

test("el pedido lleva las secciones y la cuenta", () => {
  assert.equal(textoPedido("a@b.com", ["Cuentas"]), "Hola, necesito acceso en Pulso a: Cuentas. Mi cuenta es a@b.com. ¡Gracias!");
});

test("el aviso solo nombra cosas conocidas", () => {
  assert.equal(nombreSinAcceso("cuentas"), "Cuentas");
  assert.equal(nombreSinAcceso("admin"), "Usuarios");
  assert.equal(nombreSinAcceso("<script>"), null);
  assert.equal(nombreSinAcceso(null), null);
});
