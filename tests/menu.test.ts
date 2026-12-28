// Pruebas del menú configurable de Pulso (lib/menu.ts). Correr: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { guardarPreferencia, leerPreferencia, menuIgual, menuNormalizado, moverClave, opcionesDe, opcionesDelMenu, ordenarClaves } from "../lib/menu";

const claves = (o: { key: string }[]) => o.map((x) => x.key);
const TODO = opcionesDe({ pages: ["finanzas", "cuentas", "campanas", "web"], admin: true });

test("opciones: cada persona recibe solo lo que ya puede abrir, en el orden de siempre", () => {
  assert.deepEqual(claves(TODO), ["finanzas", "medios", "cuentas", "proyectado", "cortes", "equivalencias", "web", "usuarios"]);
  assert.deepEqual(claves(opcionesDe({ pages: ["campanas", "alertas"], admin: false })), ["medios", "proyectado"]);
  assert.deepEqual(claves(opcionesDe({ pages: ["web"], admin: false })), ["web"]);
  assert.deepEqual(claves(opcionesDe({ pages: ["cuentas"], admin: false })), ["cuentas"]);
  assert.deepEqual(claves(opcionesDe({ pages: ["finanzas"], admin: false })), ["finanzas", "proyectado", "cortes", "equivalencias"]);
  assert.deepEqual(claves(opcionesDe({ pages: [], admin: true })), ["usuarios"]);
  assert.deepEqual(claves(opcionesDe({ pages: [], admin: false })), []);
  assert.equal(opcionesDe({ pages: ["anuncios"], admin: false })[0].href, "/medios/anuncios");
  assert.equal(opcionesDe({ pages: ["web"], admin: false })[0].href, "/web/origen");
});

test("orden: lo guardado primero, lo nuevo en su lugar, sin repetidos ni claves viejas", () => {
  assert.deepEqual(ordenarClaves(["a", "b", "c"], []), ["a", "b", "c"]);
  assert.deepEqual(ordenarClaves(["a", "b", "c"], ["c", "c", "zzz", "a"]), ["c", "a", "b"]);
  assert.deepEqual(ordenarClaves(["a", "b"], null), ["a", "b"]);
});

test("mover: un lugar, sin salirse de los bordes", () => {
  assert.deepEqual(moverClave(["a", "b", "c"], "b", "arriba"), ["b", "a", "c"]);
  assert.deepEqual(moverClave(["a", "b", "c"], "b", "abajo"), ["a", "c", "b"]);
  assert.deepEqual(moverClave(["a", "b", "c"], "a", "arriba"), ["a", "b", "c"]);
  assert.deepEqual(moverClave(["a", "b", "c"], "c", "abajo"), ["a", "b", "c"]);
  assert.deepEqual(moverClave(["a", "b"], "x", "arriba"), ["a", "b"]);
});

test("menú del encabezado: orden elegido, sin las apagadas, sin claves que la persona no tiene", () => {
  const pref = { orden: ["web", "usuarios"], ocultas: ["cortes", "fantasma"] };
  assert.deepEqual(claves(opcionesDelMenu(TODO, pref)), ["web", "usuarios", "finanzas", "medios", "cuentas", "proyectado", "equivalencias"]);
  assert.deepEqual(menuNormalizado(TODO, pref).ocultas, ["cortes"]);
  assert.deepEqual(claves(opcionesDelMenu(TODO, null)), claves(TODO));
  assert.deepEqual(opcionesDelMenu(TODO, { orden: [], ocultas: claves(TODO) }), []);
  // alguien que perdió el permiso de Web: su preferencia vieja no la hace reaparecer
  assert.ok(!claves(opcionesDelMenu(opcionesDe({ pages: ["finanzas"], admin: false }), pref)).includes("web"));
});

test("menuIgual ignora el orden de las apagadas pero no el de las opciones", () => {
  assert.ok(menuIgual({ orden: ["a", "b"], ocultas: ["x", "y"] }, { orden: ["a", "b"], ocultas: ["y", "x"] }));
  assert.ok(!menuIgual({ orden: ["a", "b"], ocultas: [] }, { orden: ["b", "a"], ocultas: [] }));
  assert.ok(!menuIgual({ orden: ["a"], ocultas: [] }, { orden: ["a"], ocultas: ["a"] }));
});

test("guardar y leer: usa el navegador y, si no deja o hay datos rotos, lo último guardado en la sesión", () => {
  const datos: Record<string, string> = {};
  const almacen = { getItem: (k: string) => (k in datos ? datos[k] : null), setItem: (k: string, v: string) => { datos[k] = v; } };
  assert.deepEqual(leerPreferencia(almacen), { orden: [], ocultas: [] });
  assert.equal(guardarPreferencia({ orden: ["web", "medios"], ocultas: ["cortes"] }, almacen), true);
  assert.deepEqual(leerPreferencia(almacen), { orden: ["web", "medios"], ocultas: ["cortes"] });
  datos["pulso_menu_orden"] = "{no es json";
  assert.deepEqual(leerPreferencia(almacen), { orden: ["web", "medios"], ocultas: ["cortes"] });
  const roto = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
  assert.equal(guardarPreferencia({ orden: ["z"], ocultas: [] }, roto), false);
  assert.deepEqual(leerPreferencia(roto), { orden: ["z"], ocultas: [] });
});

test("perfiles: el desplegable ofrece, en orden, solo los perfiles que la persona puede abrir", async () => {
  const { perfilesDe, esPerfil } = await import("../lib/menu");
  const nombres = (s: { pages: any[]; admin: boolean }) => perfilesDe(s).map((p) => p.perfil);
  assert.deepEqual(nombres({ pages: ["finanzas", "cuentas", "campanas", "web"], admin: true }), ["Medios/Ignite", "Cuentas", "Web", "Finanzas"]);
  assert.deepEqual(nombres({ pages: ["cuentas", "web"], admin: false }), ["Cuentas", "Web"]);
  assert.deepEqual(nombres({ pages: [], admin: true }), []);
  assert.equal(esPerfil("cortes"), false);
  assert.equal(esPerfil("web"), true);
});
