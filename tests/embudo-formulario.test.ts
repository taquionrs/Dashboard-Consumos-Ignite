import { test } from "node:test";
import assert from "node:assert/strict";
import { formFunnel } from "../lib/web/metrics";
import type { EventRow } from "../lib/web/types";

const ev = (event: string, visitor_id: string, created_at: string) => ({ event, visitor_id, created_at }) as unknown as EventRow;

test("los envíos anteriores a la primera vista del formulario no cuentan", () => {
  const steps = formFunnel([
    ev("form_submit", "viejo", "2026-12-20T10:00:00Z"),
    ev("form_view", "a", "2026-12-30T10:00:00Z"),
    ev("form_start", "a", "2026-12-30T10:00:05Z"),
    ev("form_submit", "a", "2026-12-30T10:01:00Z"),
  ]);
  assert.deepEqual(steps.map((s) => s.n), [1, 1, 1]);
});

test("sin vistas del formulario no hay embudo", () => {
  assert.deepEqual(formFunnel([ev("form_submit", "viejo", "2026-12-20T10:00:00Z")]), []);
});
