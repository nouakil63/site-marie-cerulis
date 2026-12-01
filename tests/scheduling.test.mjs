import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  DEFAULT_SETTINGS,
  getServices,
  getSlots,
  parisTime,
  formatTime,
  slotParts,
} from "../lib/model.ts";
import { signPayment, verifyPayment } from "../lib/payment.ts";
const now = Date.UTC(2026, 0, 1);
test("winter and summer keep Paris wall time", () => {
  assert.equal(
    new Date(parisTime("2026-11-23", "09:30")).toISOString(),
    "2026-11-23T08:30:00.000Z",
  );
  assert.equal(
    new Date(parisTime("2026-07-20", "09:30")).toISOString(),
    "2026-07-20T07:30:00.000Z",
  );
});
test("four fixed slots preserve the lunch break and finish at 18:30", () => {
  const slots = getSlots("2026-11-23", 120, DEFAULT_SETTINGS, [], now);
  assert.equal(formatTime(slots[0]), "09:30");
  assert.equal(formatTime(slots.at(-1)), "16:30");
  assert.deepEqual(slots.map(s=>formatTime(s)), ["09:30", "11:30", "14:30", "16:30"]);
});
test("follow-up blocks all overlapping starts", () => {
  const a = parisTime("2026-11-23", "10:00"),
    slots = getSlots(
      "2026-11-23",
      120,
      DEFAULT_SETTINGS,
      [{ start: a, end: a + 120 * 60000 }],
      now,
    );
  assert(!slots.includes(parisTime("2026-11-23", "09:30")));
  assert(!slots.includes(a));
  assert(slots.includes(parisTime("2026-11-23", "14:30")));
  assert.equal(formatTime(slots.at(-1)), "16:30");
});
test("closed Wednesday supports exceptional split windows", () => {
  assert.equal(getSlots("2026-11-25", 75, DEFAULT_SETTINGS, [], now).length, 0);
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.exceptions["2026-11-25"] = [
    { start: "08:00", end: "10:00" },
    { start: "15:00", end: "18:00" },
  ];
  const slots = getSlots("2026-11-25", 75, settings, [], now);
  assert.equal(formatTime(slots[0]), "08:00");
  assert(!slots.includes(parisTime("2026-11-25", "09:00")));
  assert(slots.includes(parisTime("2026-11-25", "15:00")));
});
test("absence overrides weekly hours", () => {
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.exceptions["2026-11-23"] = [];
  assert.deepEqual(getSlots("2026-11-23", 120, settings, [], now), []);
});
test("one-hour lead time is enforced", () => {
  const start = parisTime("2026-11-23", "09:30");
  assert(
    !getSlots(
      "2026-11-23",
      120,
      DEFAULT_SETTINGS,
      [],
      start - 30 * 60000,
    ).includes(start),
  );
});
test("custom booking lead time excludes starts before the chosen delay", () => {
  const current = parisTime("2026-11-23", "09:00");
  const slots = getSlots("2026-11-23", 75, { ...DEFAULT_SETTINGS, leadHours: 3 }, [], current);
  assert.equal(formatTime(slots[0]), "14:30");
  assert(!slots.includes(parisTime("2026-11-23", "11:45")));
});
test("locks cover appointment without blocking the next start", () => {
  const start = parisTime("2026-11-23", "09:30");
  const locks = slotParts(start, start + 120 * 60000);
  assert.equal(locks.length, 8);
  assert(!locks.includes(start + 120 * 60000));
});
test("international display preserves reservation instant", () => {
  const t = parisTime("2026-11-23", "09:30");
  assert.equal(formatTime(t, "America/Toronto"), "03:30");
  assert.equal(formatTime(t, "Indian/Reunion"), "12:30");
});
test("Systempay signature detects amount tampering and wrong keys", async () => {
  const fields = {
      vads_order_id: "reservation",
      vads_amount: "9500",
      vads_currency: "978",
      ignored: "x",
    },
    key = "test-key";
  const expected = createHmac("sha256", key)
    .update("9500+978+reservation+test-key")
    .digest("base64");
  assert.equal(await signPayment(fields, key), expected);
  assert(await verifyPayment({ ...fields, signature: expected }, key));
  assert.equal(
    await verifyPayment(
      { ...fields, vads_amount: "1", signature: expected },
      key,
    ),
    false,
  );
  assert.equal(
    await verifyPayment({ ...fields, signature: expected }, "wrong-key"),
    false,
  );
  assert.equal(await verifyPayment(fields, key), false);
});

test("all consultations reserve two hours by default", () => {
  for (const service of getServices(DEFAULT_SETTINGS)) {
    assert.equal(service.duration, 120);
    assert.equal(service.durationLabel, service.id === "premiere" ? "1 h 30 à 2 h" : service.id === "naturopathie" ? "1 h 15" : "2 h");
    const slots = getSlots("2026-11-23", service.duration, DEFAULT_SETTINGS, [], now);
    assert.equal(formatTime(slots.at(-1)), "16:30");
  }
});
