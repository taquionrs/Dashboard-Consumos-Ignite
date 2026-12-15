import test from "node:test";
import assert from "node:assert/strict";
import { agruparSegmentacion, leerSegmentacion } from "../lib/segmentacion";

const SPEC = JSON.stringify({
  age_min: 25,
  age_max: 45,
  genders: [2],
  geo_locations: { countries: ["AR"], cities: [{ name: "Córdoba", radius: 10, distance_unit: "kilometer" }] },
  excluded_geo_locations: { regions: [{ name: "Tierra del Fuego" }] },
  flexible_spec: [{ interests: [{ id: "1", name: "Café" }, { id: "2", name: "Café" }], behaviors: [{ id: "3", name: "Compradores online" }] }],
  custom_audiences: [{ id: "9", name: "Miembros WhatsApp" }],
  publisher_platforms: ["facebook", "instagram"],
  instagram_positions: ["stream", "reels"],
  targeting_automation: { advantage_audience: 1 },
});

test("leerSegmentacion: lee edad, género, lugares, intereses, audiencias y ubicaciones del anuncio", () => {
  const s = leerSegmentacion(SPEC)!;
  assert.equal(s.edad, "25 a 45");
  assert.equal(s.genero, "Mujeres");
  assert.deepEqual(s.ubicaciones, ["AR", "Córdoba (+10 km)"]);
  assert.deepEqual(s.excluidas, ["Tierra del Fuego"]);
  assert.deepEqual(s.intereses, ["Café"]);
  assert.deepEqual(s.comportamientos, ["Compradores online"]);
  assert.deepEqual(s.audiencias, ["Miembros WhatsApp"]);
  assert.equal(s.dondeSeMuestra, "Facebook, Instagram · stream, Reels");
  assert.equal(s.advantage, true);
});

test("leerSegmentacion: sin plataformas = automáticas; sin género = todos; acepta objeto; basura = null", () => {
  const s = leerSegmentacion({ age_min: 18, geo_locations: { countries: ["AR"] } })!;
  assert.equal(s.edad, "18+");
  assert.equal(s.genero, "Todos");
  assert.equal(s.dondeSeMuestra, "Automáticas");
  assert.equal(s.advantage, false);
  assert.equal(leerSegmentacion("no es json"), null);
  assert.equal(leerSegmentacion(""), null);
  assert.equal(leerSegmentacion(undefined), null);
});

test("agruparSegmentacion: un renglón por conjunto, activos primero, sin gasto afuera", () => {
  const base = { account_id: "1", account_name: "Cta", campaign_id: "c", campaign: "Camp" };
  const rows = [
    { ...base, adset_id: "a", adset_name: "A", adset_targeting: SPEC, ad_effective_status: "PAUSED", spend: "10", impressions: "100" },
    { ...base, adset_id: "a", adset_name: "A", adset_targeting: SPEC, ad_effective_status: "ACTIVE", spend: "5", impressions: "50" },
    { ...base, adset_id: "b", adset_name: "B", ad_effective_status: "PAUSED", spend: "999", impressions: "1" },
    { ...base, adset_id: "c", adset_name: "C", spend: "0", impressions: "0" },
  ];
  const r = agruparSegmentacion(rows);
  assert.deepEqual(r.map((c) => c.adsetId), ["a", "b"]);
  assert.equal(r[0].spend, 15);
  assert.equal(r[0].activo, true);
  assert.ok(r[0].segmentacion);
  assert.equal(r[1].segmentacion, undefined);
});
