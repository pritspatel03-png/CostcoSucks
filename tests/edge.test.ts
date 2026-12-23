import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, balances, billShares, parseMoney, simplify, splitItem } from "../lib/calculations.ts";
import { buildExpense, type ExpenseInput } from "../lib/expense.ts";
import { parseReceipt } from "../lib/receipt.ts";

const item = { name: "Milk", qty: 1, price: 1000, category: "Food", taxable: null, users: ["a", "b"], mode: "equal" as const, values: {} };
const good: ExpenseInput = { groupId: "g", store: "Shop", date: "2026-02-28", category: "Food", items: [item], tax: 0, tip: 0, discount: 0, total: 1000, payments: [{ user: "a", cents: 1000 }] };
const build = (patch: object) => buildExpense({ ...good, ...patch } as ExpenseInput, new Set(["a", "b"]), "a");
const rejects = (patch: object, message: RegExp) => assert.throws(() => build(patch), message);

test("a normal bill passes", () => assert.deepEqual(build({}).shares, [{ user: "a", cents: 500 }, { user: "b", cents: 500 }]));

test("no negative money anywhere", () => {
  rejects({ items: [{ ...item, price: -1000 }], total: -1000 }, /negative|more than zero/);
  rejects({ items: [item, { ...item, price: -200 }], total: 800, payments: [{ user: "a", cents: 800 }] }, /negative/);
  rejects({ tax: -100, total: 900 }, /negative/);
  rejects({ tip: -1 }, /negative/);
  rejects({ discount: -1 }, /negative/);
  rejects({ payments: [{ user: "a", cents: 1500 }, { user: "b", cents: -500 }] }, /negative/);
  rejects({ items: [{ ...item, mode: "custom", values: { a: 1500, b: -500 } }] }, /negative/);
  rejects({ items: [{ ...item, mode: "percent", values: { a: 150, b: -50 } }] }, /100/);
});

test("zero, oversized discount and junk numbers are refused", () => {
  rejects({ items: [{ ...item, price: 0 }], total: 0, payments: [] }, /more than zero/);
  rejects({ discount: 2000, total: 1 }, /discount is bigger|add up/i);
  for (const bad of [NaN, Infinity, 10.5, 2e9]) rejects({ items: [{ ...item, price: bad }] }, /price/);
});

test("bad people, payers, names and dates are refused", () => {
  rejects({ items: [{ ...item, users: [] }] }, /Choose who/);
  rejects({ items: [{ ...item, users: ["stranger"] }] }, /isn't in the group/);
  rejects({ items: [] }, /at least one item/);
  rejects({ items: [{ ...item, name: "   " }] }, /needs a name/);
  rejects({ store: "" }, /store name/);
  rejects({ payments: [{ user: "a", cents: 500 }, { user: "a", cents: 500 }] }, /only be listed once/);
  rejects({ payments: [{ user: "a", cents: 999 }] }, /add up/);
  for (const date of ["2026-02-30", "2026-13-01", "yesterday", ""]) rejects({ date }, /date/);
  rejects({ receiptPath: "other/x.jpg" }, /another group/);
  rejects({ receiptPath: "g/../other/x.jpg" }, /another group/);
});

test("tiny, free and discounted items never give a negative share", () => {
  assert.deepEqual(splitItem(1, ["a", "b", "c", "d"]).map((s) => s.cents), [1, 0, 0, 0]);
  assert.deepEqual(build({ items: [{ ...item, price: 0 }, item] }).total, 1000);
  for (let discount = 0; discount <= 303; discount++) {
    const items = [{ splits: splitItem(100, ["a"]) }, { splits: splitItem(1, ["b"]) }, { splits: splitItem(202, ["a", "b", "c"]) }];
    const shares = billShares(items, 303 - discount);
    assert.ok(shares.every((s) => s.cents >= 0), `negative share at discount ${discount}`);
    assert.equal(shares.reduce((a, s) => a + s.cents, 0), 303 - discount);
  }
});

test("balances always net to zero and settle in fewer payments than people", () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const people = ["a", "b", "c", "d", "e"];
  for (let round = 0; round < 300; round++) {
    const total = 1 + random(100000);
    const split = (parts: number[]) => allocate(total, parts).map((cents, i) => ({ user: people[i], cents }));
    const net = balances({ expenses: [{ payments: split(people.map(() => random(5))), shares: split(people.map(() => random(5))) }], settlements: [] });
    assert.equal([...net.values()].reduce((a, b) => a + b, 0), 0);
    const plan = simplify(net);
    assert.ok(plan.length < people.length && plan.every((p) => p.cents > 0));
    const after = balances({ expenses: [], settlements: plan });
    for (const [u, c] of net) assert.equal(c + (after.get(u) ?? 0), 0);
  }
});

test("coupon lines from a scan become discount, and odd input is survived", () => {
  const r = parseReceipt(JSON.stringify({ items: [{ name: "Rice", price: 20 }, { name: "COUPON", price: -3 }], tax: -1, total: -5 }));
  assert.deepEqual(r.items.map((i) => i.price), [2000]);
  assert.deepEqual([r.discount, r.tax, r.total], [300, 0, 0]);
  assert.equal(parseReceipt('{"items":[{"name":null,"price":"abc","qty":-2}]}').items[0].price, 0);
  for (const junk of ["", "null", "[]", "{}", '{"items":5}']) assert.throws(() => parseReceipt(junk));
  for (const junk of ["", ".", "-", "1.2.3", "1e5", "$", "12abc"]) assert.equal(parseMoney(junk), null, junk);
});
