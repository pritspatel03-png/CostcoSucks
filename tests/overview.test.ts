import { test } from "node:test";
import assert from "node:assert/strict";
import { overview } from "../lib/overview.ts";

test("admin totals add up and debts stay inside their group", () => {
  const bill = (group: string, payer: string, eater: string, total: number) => ({
    group, store: "Costco", date: "2026-03-02", total, items: [{ category: "Food", cents: total - 100 }],
    payments: [{ user: payer, cents: total }], shares: [{ user: eater, cents: total }],
  });
  const o = overview([bill("g1", "a", "b", 1000), bill("g2", "b", "a", 1000)], [{ group: "g1", from: "b", to: "a", cents: 400 }], "2026-03");
  assert.equal(o.spent, 2000);
  assert.equal(o.settled, 400);
  assert.equal(o.outstanding, 1600);
  assert.equal(o.categories[0].cents, 2000);
  assert.equal(o.byMonth[5].cents, 2000);
  assert.equal(o.net.get("a"), -400);
});
