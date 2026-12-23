import { test } from "node:test";
import assert from "node:assert/strict";
import { prevMonth, summarize, trend } from "../lib/stats.ts";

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

test("each category is compared with last month", () => {
  const row = (date: string, category: string, cents: number) => ({ date, store: "S", currency: "CAD", share: cents, paid: 0, items: [{ category, cents }] });
  const s = summarize([row("2026-03-01", "Groceries", 1150), row("2026-02-01", "Groceries", 1000), row("2026-02-02", "Dining", 500), row("2026-03-02", "Other", 200)], "2026-03");
  assert.deepEqual(s.changes.map((c) => [c.name, trend(c.now, c.before)]), [["Groceries", "15% up"], ["Other", "new this month"], ["Dining", "100% down"]]);
  assert.equal(trend(920, 1000), "8% down");
  assert.equal(trend(1001, 1000), "no change");
});
