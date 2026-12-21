import test from "node:test";
import assert from "node:assert/strict";
import { etiquetaEvento, etiquetaDestino } from "../lib/web/etiquetas";

test("eventos conocidos se traducen y los desconocidos quedan tal cual", () => {
  assert.equal(etiquetaEvento("scroll"), "Bajó por la página");
  assert.equal(etiquetaEvento("click"), "Clic en una red social");
  assert.equal(etiquetaEvento("post_click"), "Clic en un video o publicación");
  assert.equal(etiquetaEvento("evento_nuevo"), "evento_nuevo");
});

test("scroll: porcentaje legible", () => {
  assert.equal(etiquetaDestino("scroll", "100"), "Hasta el 100 % de la página");
});

test("formularios: conocidos, desconocido con código", () => {
  assert.equal(etiquetaDestino("form_submit", "f_alta"), "Alta a la comunidad");
  assert.match(etiquetaDestino("form_submit", "fhnhp9j"), /El Enjambre/);
  assert.equal(etiquetaDestino("form_submit", "zzz"), "Formulario (código zzz)");
});

test("errores se agrupan por código", () => {
  assert.equal(etiquetaDestino("form_error", "403: No pudimos verificar que sos una persona."), "No pasó la verificación de persona (CAPTCHA)");
  assert.equal(etiquetaDestino("form_error", "400: falta algo"), "Faltó completar un campo");
  assert.equal(etiquetaDestino("form_error", "404: x"), "El formulario ya no estaba disponible");
  assert.equal(etiquetaDestino("form_error", "413: x"), "El envío era demasiado grande");
  assert.equal(etiquetaDestino("form_error", "429: x"), "Demasiados envíos seguidos");
  assert.equal(etiquetaDestino("form_error", "500: x"), "Otro error");
});

test("descartados, WhatsApp, redes y posts", () => {
  assert.equal(etiquetaDestino("form_descartado", "sin_interaccion"), "No hubo interacción con el formulario");
  assert.match(etiquetaDestino("form_descartado", "demasiado_rapido_312ms"), /casi instantáneo/);
  assert.equal(etiquetaDestino("whatsapp_click", "villa-devoto"), "Villa Devoto");
  assert.equal(etiquetaDestino("click", "tiktok"), "TikTok");
  assert.equal(etiquetaDestino("post_click", "https://www.youtube.com/watch?v=abc"), "youtube.com");
  assert.equal(etiquetaDestino("popup_view", "p1"), "Ventana (código p1)");
});

test("destino desconocido o vacío no rompe", () => {
  assert.equal(etiquetaDestino("otro_evento", "algo"), "algo");
  assert.equal(etiquetaDestino("scroll", ""), "");
  assert.equal(etiquetaDestino("scroll", null), "");
});

test("Web y Vista general comparten diccionario: no queda EVENT_LABEL en range.ts", async () => {
  const fs = await import("node:fs");
  assert.ok(!/EVENT_LABEL/.test(fs.readFileSync("lib/web/range.ts", "utf8")));
});
