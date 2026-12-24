import { test } from "node:test";
import assert from "node:assert/strict";
import { MEDIOS_PAGES, PAGE_KEYS } from "../lib/access";
import { nombreSinAcceso, resumenAcceso, textoPedido } from "../lib/tuAcceso";

test("un perfil entero se nombra por su perfil", () => {
  const r = resumenAcceso({ pages: MEDIOS_PAGES, admin: false });
  assert.equal(r.nivel, "Medios/Ignite");
  assert.equal(r.explica, "Ves 1 de 4 secciones.");
  assert.ok(r.incluye.some((i) => i.label === "Vista general"));
  assert.equal(r.incluye.find((i) => i.key === "medios")?.detalle, "Campañas, Anuncios, Comparación de plataformas y Alertas");
  assert.deepEqual(r.faltan.map((f) => f.key), ["finanzas", "cuentas", "web"]);
});

test("Solo Finanzas no incluye la Vista general", () => {
  const r = resumenAcceso({ pages: ["finanzas"], admin: false });
  assert.equal(r.nivel, "Finanzas");
  assert.ok(!r.incluye.some((i) => i.label === "Vista general"));
  assert.match(r.incluye.find((i) => i.key === "finanzas")!.detalle!, /Cortes y Equivalencias/);
  assert.ok(r.faltan.every((f) => f.detalle));
  assert.equal(r.faltan.filter((f) => f.label === "Medios").length, 1);
});

test("administrador, completo, combinado y personalizado", () => {
  assert.equal(resumenAcceso({ pages: PAGE_KEYS, admin: true }).nivel, "Administrador");
  assert.ok(resumenAcceso({ pages: PAGE_KEYS, admin: true }).incluye.some((i) => i.label === "Usuarios"));
  assert.equal(resumenAcceso({ pages: PAGE_KEYS, admin: false }).nivel, "Acceso completo");
  assert.equal(resumenAcceso({ pages: ["cuentas", "web"], admin: false }).nivel, "Varios perfiles");
  assert.equal(resumenAcceso({ pages: ["campanas", "web"], admin: false }).nivel, "Acceso personalizado");
});

test("Medios a medias: cada lado detalla lo suyo", () => {
  const r = resumenAcceso({ pages: ["alertas"], admin: false });
  assert.equal(r.incluye.find((i) => i.key === "medios")?.detalle, "Alertas");
  assert.equal(r.faltan.find((i) => i.key === "medios")?.detalle, "Campañas, Anuncios y Comparación de plataformas");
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
