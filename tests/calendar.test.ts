import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, isMonth, monthGrid, shiftMonth } from "../lib/calendar.ts";

test("month grid handles leap years, year ends and junk", () => {
  assert.equal(monthGrid("2028-02").filter(Boolean).length, 29);
  assert.equal(monthGrid("2026-02").filter(Boolean).length, 28);
  assert.equal(monthGrid("2026-12").indexOf("2026-12-01"), 2); // a Tuesday
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  for (const junk of ["2026-13", "2026-00", "abc", "", undefined, "2026-1"]) assert.equal(isMonth(junk), false);
  assert.deepEqual([compact(1), compact(999), compact(4500), compact(123456)], ["0.01", "9.99", "45", "1.2k"]);
});
