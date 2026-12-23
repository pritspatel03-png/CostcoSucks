import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, compact, isMonth, monthGrid, shiftMonth } from "../lib/calendar.ts";
import { clockTime } from "../lib/receipt.ts";

test("month grid handles leap years, year ends and junk", () => {
  assert.equal(monthGrid("2028-02").filter(Boolean).length, 29);
  assert.equal(monthGrid("2026-02").filter(Boolean).length, 28);
  assert.equal(monthGrid("2026-12").indexOf("2026-12-01"), 2); // a Tuesday
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  for (const junk of ["2026-13", "2026-00", "abc", "", undefined, "2026-1"]) assert.equal(isMonth(junk), false);
  assert.deepEqual([compact(1), compact(999), compact(4500), compact(123456)], ["0.01", "9.99", "45", "1.2k"]);
});

test("purchase times are read and shown, junk is dropped", () => {
  assert.deepEqual(["00:05", "12:00", "18:42"].map(clock), ["12:05 a.m.", "12:00 p.m.", "6:42 p.m."]);
  assert.deepEqual(["9:05", "18:42:10", "24:00", "10:75", "noon", 1842, null].map(clockTime), ["09:05", "18:42", null, null, null, null, null]);
});
