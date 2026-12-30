import { test } from "node:test";
import assert from "node:assert/strict";
import { mensajesSemanales } from "../lib/alertaSemanal";
import { armarSemana } from "../lib/proyectadoCore";

test("alerta semanal: total y detalle por cliente, con el cambio contra la semana anterior", () => {
  const f = (date: string, spend: number) => ({ plataforma: "meta", accountId: "1", accountName: "Cuenta X", campaignName: "a", date, spend, impressions: 100, clicks: 10 });
  const base = { desde: "2026-12-21", hasta: "2026-12-27", anteriorDesde: "2026-12-14", anteriorHasta: "2026-12-20" };
  const [texto] = mensajesSemanales({ ...base, clientes: armarSemana([f("2026-12-22", 1500), f("2026-12-15", 1000)], null, base.desde) });
  assert.match(texto, /\*TOTAL\*\n• Inversión: \$ 1\.500 ▲ 50%/);
  assert.match(texto, /\*Cuenta X\*/);
  assert.match(texto, /Seguidores por pauta \(Meta\): sin dato/);
  assert.match(mensajesSemanales({ ...base, clientes: [] })[0], /No tenemos datos/);
  assert.doesNotMatch(texto, /Google Ads|TikTok Ads/);
});

test("alerta semanal: Google y TikTok aparte si hubo inversión, y en varios mensajes si es larga", () => {
  const f = (plataforma: string, cuenta: string, spend: number) => ({ plataforma, accountId: cuenta, accountName: cuenta, campaignName: plataforma, date: "2026-12-22", spend, impressions: 100, clicks: 10 });
  const base = { desde: "2026-12-21", hasta: "2026-12-27", anteriorDesde: "2026-12-14", anteriorHasta: "2026-12-20" };
  const filas = Array.from({ length: 20 }, (_, i) => [f("meta", `Cliente ${i}`, 1000), f("google", `Cliente ${i}`, 500), f("tiktok", `Cliente ${i}`, 200)]).flat();
  const textos = mensajesSemanales({ ...base, clientes: armarSemana(filas, null, base.desde) });
  assert.ok(textos.length > 1 && textos.every((t) => t.length <= 4000));
  assert.match(textos[0], /_Google Ads_\n• Inversión: \$ 10\.000/);
  assert.equal(textos.join("\n").split("_TikTok Ads_").length - 1, 21);
});
