import test from "node:test";
import assert from "node:assert/strict";
import { separarRobots } from "../lib/web/robots";
import type { EventRow } from "../lib/web/types";

const ev = (o: Partial<EventRow>): EventRow => ({ created_at: "2026-12-16T15:48:55Z", client: "la-escapada", event: "pageview", visitor_id: "v1", country: "AR", device: "mobile", ...o });

test("separarRobots: EE. UU. + computadora + sin origen = robot", () => {
  const r = separarRobots([ev({ visitor_id: "bot", country: "US", device: "desktop" }), ev({ visitor_id: "bot", country: "US", device: "desktop", event: "scroll", target: "50" }), ev({ visitor_id: "persona" })]);
  assert.equal(r.robots, 1);
  assert.equal(r.eventosRobots, 2);
  assert.deepEqual(r.limpios.map((e) => e.visitor_id), ["persona"]);
});

test("separarRobots: con etiquetas utm_ o página de origen no es robot, ni un visitante de otro país", () => {
  const r = separarRobots([
    ev({ visitor_id: "a", country: "US", device: "desktop", utm_source: "ig" }),
    ev({ visitor_id: "b", country: "US", device: "desktop", referrer: "https://l.instagram.com/" }),
    ev({ visitor_id: "c", country: "US", device: "mobile" }),
    ev({ visitor_id: "d", country: "BR", device: "desktop" }),
  ]);
  assert.equal(r.robots, 0);
  assert.equal(r.limpios.length, 4);
});

test("separarRobots: si algún evento del visitante trae origen, se queda; los eventos sin identificar no se tocan", () => {
  const r = separarRobots([
    ev({ visitor_id: "x", country: "US", device: "desktop" }),
    ev({ visitor_id: "x", country: "US", device: "desktop", utm_campaign: "c" }),
    ev({ visitor_id: null, session_id: null, country: "US", device: "desktop" }),
  ]);
  assert.equal(r.robots, 0);
  assert.equal(r.limpios.length, 3);
});
