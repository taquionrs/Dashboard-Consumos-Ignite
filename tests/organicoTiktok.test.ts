// TikTok orgánico solo entrega los últimos 60 días: el período largo se recorta en vez de fallar.
import test from "node:test";
import assert from "node:assert/strict";
import { rangoTiktok } from "../lib/organicoCore";

test("TikTok: se recorta a los últimos 60 días y avisa", () => {
  // hoy 2026-12-11 → la ventana empieza el 2026-10-13
  assert.deepEqual(rangoTiktok("2026-01-05", "2026-12-11", "2026-12-11"), { desde: "2026-10-13", hasta: "2026-12-11", recortado: true });
  assert.deepEqual(rangoTiktok("2026-12-01", "2026-12-11", "2026-12-11"), { desde: "2026-12-01", hasta: "2026-12-11", recortado: false });
  assert.equal(rangoTiktok("2026-01-01", "2026-03-01", "2026-12-11"), null);
});
