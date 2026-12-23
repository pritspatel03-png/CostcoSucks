import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, balances, billShares, parseMoney, simplify, splitItem, totalGap } from "../lib/calculations.ts";
import { parseReceipt } from "../lib/receipt.ts";

const item = (price: number, users: string[]) => ({ splits: splitItem(price, users) });
const paid = (user: string, cents: number) => ({ user, cents });

test("worked $100 Costco example", () => {
  const items = [
    item(1000, ["prit", "roommate"]),
    item(4000, ["prit", "uncle", "aunt", "roommate"]),
    item(2000, ["aunt"]),
    item(3000, ["uncle", "aunt"]),
  ];
  const shares = billShares(items, 10000);
  assert.deepEqual(Object.fromEntries(shares.map((s) => [s.user, s.cents])), { prit: 1500, roommate: 1500, uncle: 2500, aunt: 4500 });
  const net = balances({ expenses: [{ payments: [paid("prit", 7000), paid("uncle", 3000)], shares }], settlements: [] });
  assert.deepEqual(Object.fromEntries(net), { prit: 5500, uncle: 500, aunt: -4500, roommate: -1500 });
  assert.deepEqual(simplify(net), [
    { from: "aunt", to: "prit", cents: 4500 },
    { from: "roommate", to: "prit", cents: 1000 },
    { from: "roommate", to: "uncle", cents: 500 },
  ]);
});

test("rounding always sums exactly, including refunds", () => {
  assert.deepEqual(allocate(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(allocate(-100, [1, 1, 1]), [-34, -33, -33]);
  for (let t = 0; t < 500; t++) assert.equal(allocate(t, [3, 7, 11, 1]).reduce((a, b) => a + b), t);
});

test("printed tax and discount are shared in proportion", () => {
  const items = [item(3000, ["a"]), item(1000, ["b"])];
  assert.deepEqual(billShares(items, 4520), [paid("a", 3390), paid("b", 1130)]);
  assert.deepEqual(billShares(items, 3600), [paid("a", 2700), paid("b", 900)]);
});

test("custom and percent splits are validated", () => {
  assert.throws(() => splitItem(1000, ["a", "b"], "custom", { a: 500, b: 400 }));
  assert.throws(() => splitItem(1000, ["a", "b"], "percent", { a: 50, b: 40 }));
  assert.throws(() => splitItem(1000, []));
  assert.deepEqual(splitItem(999, ["a", "b"], "percent", { a: 50, b: 50 }), [paid("a", 500), paid("b", 499)]);
});

test("partial settlement reduces the debt", () => {
  const expenses = [{ payments: [paid("a", 1000)], shares: [paid("a", 500), paid("b", 500)] }];
  const net = balances({ expenses, settlements: [{ from: "b", to: "a", cents: 200 }] });
  assert.deepEqual(simplify(net), [{ from: "b", to: "a", cents: 300 }]);
});

test("money parsing has no float drift", () => {
  assert.equal(parseMoney("$1,234.56"), 123456);
  assert.equal(parseMoney("0.07"), 7);
  assert.equal(parseMoney("-3.5"), -350);
  assert.equal(parseMoney("12.345"), null);
  assert.equal(parseMoney("abc"), null);
});

test("receipt JSON is converted to cents and checked", () => {
  const r = parseReceipt('```json\n{"store":"Costco","date":"2026-01-05","items":[{"name":"Milk","qty":2,"price":7.94}],"tax":1.03,"total":8.97}\n```');
  assert.equal(r.items[0].price, 794);
  assert.equal(totalGap({ items: [794], tax: r.tax, tip: r.tip, discount: r.discount, total: r.total! }), 0);
  assert.equal(totalGap({ items: [794], tax: 0, tip: 0, discount: 0, total: 897 }), 103);
  assert.throws(() => parseReceipt("sorry, I cannot"));
});
