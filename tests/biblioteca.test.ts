// Pruebas de la Biblioteca de Pulso (lib/biblioteca.ts). Correr: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DOCUMENTOS, documentoPorId, revisarDocumentos, seriesDe, visiblesDe, CATEGORIAS } from "../lib/biblioteca";

const RAIZ = join(__dirname, "..", "biblioteca");

function archivosDe(dir: string, base = ""): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    const rel = base ? `${base}/${n}` : n;
    return statSync(ruta).isDirectory() ? archivosDe(ruta, rel) : [rel];
  });
}

test("una ficha por cada archivo de la carpeta biblioteca/ y un archivo por cada ficha", () => {
  const enCarpeta = archivosDe(RAIZ).sort();
  const enFichas = DOCUMENTOS.map((d) => d.archivo).sort();
  assert.deepEqual(enCarpeta.filter((f) => !enFichas.includes(f)), [], "archivos sin ficha: sumá la ficha en lib/biblioteca.ts");
  assert.deepEqual(enFichas.filter((f) => !enCarpeta.includes(f)), [], "fichas sin archivo: copiá el PDF en biblioteca/");
});

test("la lista está bien armada: ids únicos, una versión vigente por serie, categorías y fechas válidas", () => {
  assert.deepEqual(revisarDocumentos(), []);
  assert.ok(revisarDocumentos([...DOCUMENTOS, DOCUMENTOS[0]]).length > 0, "detecta un id repetido");
});

test("todos los archivos son PDF de verdad", () => {
  for (const d of DOCUMENTOS) {
    assert.ok(existsSync(join(RAIZ, d.archivo)), d.archivo);
    assert.equal(readFileSync(join(RAIZ, d.archivo)).subarray(0, 4).toString(), "%PDF", d.archivo);
  }
});

test("series: la vigente primero y las anteriores aparte; búsqueda por id", () => {
  const eventos = seriesDe("criterios").find((s) => s.vigente.serie === "eventos-de-las-landings")!;
  assert.equal(eventos.vigente.version, "V2");
  assert.equal(eventos.anteriores.length, 2);
  assert.equal(documentoPorId("plan-de-utms-de-las-landings")?.categoria, "web");
  assert.equal(documentoPorId("../etc/passwd"), undefined);
  for (const c of CATEGORIAS) assert.ok(seriesDe(c.key).length > 0, `categoría vacía: ${c.key}`);
});

test("la pantalla muestra solo la última versión, y ninguna de un documento reemplazado", () => {
  const todos = CATEGORIAS.flatMap((c) => visiblesDe(c.key));
  assert.ok(todos.every((d) => d.vigente && !d.reemplazadoPor));
  assert.ok(!todos.some((d) => d.serie === "eventos-de-las-landings"));
  assert.equal(todos.filter((d) => d.serie === "medicion-de-las-landings").length, 1);
});
