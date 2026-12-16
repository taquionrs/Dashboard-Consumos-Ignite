// Análisis de creatividades: agrupar las filas de Windsor por anuncio y calcular CTR, CPC, ROAS y frecuencia.
import test from "node:test";
import assert from "node:assert/strict";
import { agruparCreatividades, filtrarCreatividades } from "../lib/creatividades";
import { clientePorId } from "../lib/clientesComunidades";

const fila = (o: Record<string, unknown>) => ({
  account_id: "1669338306456901", account_name: "TQN - Growing 2 - LC", campaign_id: "c1", campaign: "TQN_META_ENJAMBRE", adset_id: "s1", adset_name: "CDE | Categorías",
  ad_id: "a1", ad_name: "Anuncio 1", thumbnail_url: "https://cdn/x.jpg", spend: 100, impressions: 1000, clicks: 25, reach: 200, frequency: 5, ...o,
});

test("calcula CTR, CPC, ROAS y la frecuencia de cada anuncio", () => {
  const [c] = agruparCreatividades([fila({ actions_offsite_conversion_fb_pixel_purchase: 4, action_values_purchase: 500 })], true);
  assert.equal(c.ctr, 2.5);
  assert.equal(c.cpc, 4);
  assert.equal(c.compras, 4);
  assert.equal(c.valorCompras, 500);
  assert.equal(c.roas, 5);
  assert.equal(c.frecuencia, 5);
  assert.equal(c.adsetName, "CDE | Categorías");
});

test("suma las filas de un mismo anuncio y pondera la frecuencia por impresiones", () => {
  const [c] = agruparCreatividades([fila({ impressions: 1000, frequency: 2 }), fila({ impressions: 3000, frequency: 4, spend: 50, clicks: 5 })], false);
  assert.equal(c.spend, 150);
  assert.equal(c.impressions, 4000);
  assert.equal(c.frecuencia, 3.5);
  assert.equal(c.compras, undefined, "sin la capa de compras no se inventa un 0");
  assert.equal(c.roas, undefined);
});

test("sin frecuencia de Windsor, usa impresiones ÷ alcance", () => {
  const [c] = agruparCreatividades([fila({ frequency: undefined, impressions: 900, reach: 300 })], false);
  assert.equal(c.frecuencia, 3);
});

test("deja afuera los anuncios sin gasto y ordena de más a menos gastado", () => {
  const r = agruparCreatividades([fila({ ad_id: "a1", spend: 10 }), fila({ ad_id: "a2", spend: 0 }), fila({ ad_id: "a3", spend: 90 })], false);
  assert.deepEqual(r.map((c) => c.adId), ["a3", "a1"]);
});

test("sin clics el CPC es 0 y sin valor de compras no hay ROAS", () => {
  const [c] = agruparCreatividades([fila({ clicks: 0, action_values_purchase: 0 })], true);
  assert.equal(c.cpc, 0);
  assert.equal(c.roas, undefined);
});

test("filtra por cuenta o por las campañas de un cliente", () => {
  const items = agruparCreatividades(
    [fila({ ad_id: "a1" }), fila({ ad_id: "a2", campaign: "TQN_META_CORTADO_EN_JARRITO" }), fila({ ad_id: "a3", account_id: "999", account_name: "Otra" })],
    false
  );
  assert.equal(filtrarCreatividades(items, { cuenta: "act_999" }).length, 1);
  assert.equal(filtrarCreatividades(items, {}).length, 3);
  const cortado = filtrarCreatividades(items, { cliente: clientePorId("cortado-en-jarrito") });
  assert.deepEqual(cortado.map((c) => c.adId), ["a2"]);
});

test("marca los anuncios activos y ordena por fecha de creación, los más nuevos primero", () => {
  const out = agruparCreatividades(
    [
      fila({ ad_id: "viejo", ad_name: "Viejo", spend: 500, ad_effective_status: "PAUSED", ad_created_time: "2026-09-01T10:00:00-0300" }),
      fila({ ad_id: "nuevo", ad_name: "Nuevo", spend: 50, ad_effective_status: "ACTIVE", ad_created_time: "2026-12-01T10:00:00-0300" }),
      fila({ ad_id: "medio", ad_name: "Medio", spend: 100, ad_effective_status: "ADSET_PAUSED", ad_created_time: "2026-11-01T10:00:00-0300" }),
      fila({ ad_id: "sinestado", ad_name: "Sin estado", spend: 10 }),
    ],
    true
  );
  assert.deepEqual(out.map((c) => c.adId), ["nuevo", "medio", "viejo", "sinestado"]);
  assert.equal(out[0].activa, true);
  assert.equal(out[1].activa, false);
  assert.equal(out[2].activa, false);
  assert.equal(out[3].activa, undefined);
  assert.ok(out[0].creadaEl?.startsWith("2026-12-01"));
});

// ---------- Hook rate y Hold rate (videos) ----------
import { diagnosticoVideo, fusionarVideo } from "../lib/creatividades";
import { paraElCliente } from "../lib/compartirCore";

test("hook = reproducciones de 3 s ÷ impresiones; hold = ThruPlays ÷ reproducciones de 3 s (como el reporte del Enjambre)", () => {
  const items = agruparCreatividades([fila({ impressions: 1000 })], false);
  const [c] = fusionarVideo(items, [{ account_id: "1669338306456901", ad_id: "a1", actions_video_view: 336, video_thruplay_watched_actions_video_view: 50 }]);
  assert.equal(c.plays3s, 336);
  assert.equal(c.hook, 33.6);
  assert.equal(c.hold, (50 / 336) * 100);
});

test("un anuncio sin reproducciones (imagen) queda sin hook ni hold", () => {
  const items = agruparCreatividades([fila({}), fila({ ad_id: "a2" })], false);
  const r = fusionarVideo(items, [{ account_id: "1669338306456901", ad_id: "a1", actions_video_view: 0, video_thruplay_watched_actions_video_view: 0 }]);
  assert.ok(r.every((c) => c.hook === undefined && c.hold === undefined));
});

test("diagnóstico con los cortes del reporte (hook 30 %, hold 20 %)", () => {
  const d = (hook: number, hold: number, impressions = 5000) => diagnosticoVideo({ hook, hold, impressions })?.tono;
  assert.equal(d(44.8, 39.5), "bien");
  assert.equal(d(32.8, 10.3), "reeditar");
  assert.equal(d(29.6, 21.7), "apertura");
  assert.equal(d(23.5, 15.5), "pausar");
  assert.equal(d(40, 40, 500), "poco");
  assert.equal(diagnosticoVideo({ hook: undefined, hold: undefined, impressions: 9000 }), null);
});

test("el link del cliente no lleva hook ni hold", () => {
  const items = fusionarVideo(agruparCreatividades([fila({ impressions: 1000 })], false), [{ account_id: "1669338306456901", ad_id: "a1", actions_video_view: 400, video_thruplay_watched_actions_video_view: 100 }]);
  assert.equal(items[0].hook, 40);
  const [fuera] = paraElCliente(items);
  assert.equal(fuera.hook, undefined);
  assert.equal(fuera.hold, undefined);
  assert.equal(fuera.plays3s, undefined);
  assert.equal(fuera.thruplays, undefined);
});
