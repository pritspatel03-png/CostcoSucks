import { test } from "node:test";
import assert from "node:assert/strict";
import { prevMonth, summarize } from "../lib/stats.ts";

test("stats use my share, and categories add back up to it", () => {
  const s = summarize([
    { date: "2026-03-02", store: "Costco", currency: "CAD", share: 1130, paid: 4000, items: [{ category: "Groceries", cents: 750 }, { category: "Household", cents: 250 }] },
    { date: "2026-02-27", store: "Cafe", currency: "CAD", share: 500, paid: 0, items: [{ category: "Dining", cents: 500 }] },
  ], "2026-03");
  assert.equal(s.thisMonth, 1130);
  assert.equal(s.lastMonth, 500);
  assert.equal(s.categories.reduce((a, c) => a + c.cents, 0), s.share);
  assert.equal(s.paid, 4000);
  assert.equal(prevMonth("2026-01"), "2025-12");
  assert.equal(prevMonth("2026-03"), "2026-02");
});
