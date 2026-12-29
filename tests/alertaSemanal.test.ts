import { test } from "node:test";
import assert from "node:assert/strict";
import { mensajeSemanal } from "../lib/alertaSemanal";
import { armarSemana } from "../lib/proyectadoCore";

test("alerta semanal: total y detalle por cliente, con el cambio contra la semana anterior", () => {
  const f = (date: string, spend: number) => ({ plataforma: "meta", accountId: "1", accountName: "Cuenta X", campaignName: "a", date, spend, impressions: 100, clicks: 10 });
  const base = { desde: "2026-12-21", hasta: "2026-12-27", anteriorDesde: "2026-12-14", anteriorHasta: "2026-12-20" };
  const texto = mensajeSemanal({ ...base, clientes: armarSemana([f("2026-12-22", 1500), f("2026-12-15", 1000)], null, base.desde) });
  assert.match(texto, /\*TOTAL\*\n• Inversión: \$ 1\.500 ▲ 50%/);
  assert.match(texto, /\*Cuenta X\*/);
  assert.match(texto, /Seguidores por pauta \(Meta\): sin dato/);
  assert.match(mensajeSemanal({ ...base, clientes: [] }), /No tenemos datos/);
});
