// Link de anuncio de Meta: tiene que ser un link completo (destino + UTMs), no solo los parámetros.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLinkFromUrl, buildMetaLink, buildTikTokLink, reviewOf, TIKTOK_CAMPAIGN, META_PARAMS, PERFILES, PRESETS } from "../lib/web/utm";

test("el link de Meta lleva el destino y las UTMs con los nombres que completa Meta", () => {
  const l = buildMetaLink("https://landing-la-escapada.netlify.app");
  assert.equal(l, `https://landing-la-escapada.netlify.app/?${META_PARAMS}`);
  assert.match(l, /^https:\/\//);
  assert.match(l, /utm_campaign=\{\{campaign\.name\}\}&utm_content=\{\{ad\.name\}\}$/);
});

test("conserva los parámetros que ya traía el destino", () => {
  assert.match(buildMetaLink("https://sitio.com.ar/promo?ref=1"), /^https:\/\/sitio\.com\.ar\/promo\?ref=1&utm_source=meta/);
});

test("el botón copia el link completo, también en Meta (no solo los parámetros)", () => {
  const src = readFileSync(new URL("../app/components/WebLinkTool.tsx", import.meta.url), "utf8");
  assert.match(src, /const texto = link;/);
  assert.ok(!/res\.meta \? META_PARAMS/.test(src));
});

test("cada red tiene su link de perfil, permanente y distinto", () => {
  const links = PERFILES.map(({ red, preset }) => {
    const p = PRESETS.find((x) => x.id === preset)!;
    assert.equal(p.source, red);
    assert.equal(p.content, "bio");
    assert.ok(p.permanent);
    return buildLinkFromUrl("https://sitio.com.ar", p);
  });
  assert.equal(new Set(links).size, 7);
});

test("el link de TikTok lleva los nombres que completa TikTok y pasa la revisión", () => {
  assert.equal(buildTikTokLink("https://sitio.com.ar"), "https://sitio.com.ar/?utm_source=tiktok&utm_medium=paid_social&utm_campaign=__CAMPAIGN_NAME__&utm_content=__CID_NAME__");
  assert.deepEqual(reviewOf(TIKTOK_CAMPAIGN, ""), []);
});
