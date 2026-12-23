// All money math. Pure functions, integer cents only.
export type Share = { user: string; cents: number };
export type SplitMode = "equal" | "custom" | "percent";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Split `total` cents by `weights` using largest remainder; the parts always sum to `total`. */
export function allocate(total: number, weights: number[]): number[] {
  if (!weights.length) throw new Error("nobody to split between");
  if (total < 0) return allocate(-total, weights).map((c) => 0 - c);
  let w = weights.map((x) => Math.max(0, x));
  if (!sum(w)) w = w.map(() => 1);
  const all = sum(w);
  const exact = w.map((x) => (total * x) / all);
  const parts = exact.map(Math.floor);
  const order = exact.map((e, i) => [e - parts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0, left = total - sum(parts); k < left; k++) parts[order[k][1]]++;
  return parts;
}

/** Split one item. `values`: cents per user (custom) or percent per user (percent). */
export function splitItem(price: number, users: string[], mode: SplitMode = "equal", values: Record<string, number> = {}): Share[] {
  if (!users.length) throw new Error("Choose who this item is for");
  const v = users.map((u) => values[u] ?? 0);
  let cents: number[];
  if (mode === "custom") {
    if (v.some((x) => x < 0)) throw new Error("Amounts can't be negative");
    if (sum(v) !== price) throw new Error("Custom amounts must add up to the item price");
    cents = v;
  } else if (mode === "percent") {
    if (v.some((x) => x < 0) || Math.abs(sum(v) - 100) > 0.001) throw new Error("Percentages must add up to 100");
    cents = allocate(price, v);
  } else cents = allocate(price, users.map(() => 1));
  return users.map((user, i) => ({ user, cents: cents[i] }));
}

/** Each person's final share: their items, plus the printed tax + tip - discount in proportion. */
export function billShares(items: { splits: Share[] }[], total: number): Share[] {
  const base = new Map<string, number>();
  for (const i of items) for (const s of i.splits) base.set(s.user, (base.get(s.user) ?? 0) + s.cents);
  const users = [...base.keys()];
  const own = users.map((u) => base.get(u)!);
  const extra = allocate(total - sum(own), own);
  return users.map((user, i) => ({ user, cents: own[i] + extra[i] }));
}

/** How far items - discount + tax + tip is from the printed total. */
export function totalGap(b: { items: number[]; tax: number; tip: number; discount: number; total: number }): number {
  return b.total - (sum(b.items) - b.discount + b.tax + b.tip);
}
export const TOLERANCE = 2;

export type Ledger = {
  expenses: { payments: Share[]; shares: Share[] }[];
  settlements: { from: string; to: string; cents: number }[];
};

/** Positive = is owed money. */
export function balances({ expenses, settlements }: Ledger): Map<string, number> {
  const net = new Map<string, number>();
  const add = (u: string, c: number) => net.set(u, (net.get(u) ?? 0) + c);
  for (const e of expenses) {
    for (const p of e.payments) add(p.user, p.cents);
    for (const s of e.shares) add(s.user, -s.cents);
  }
  for (const s of settlements) {
    add(s.from, s.cents);
    add(s.to, -s.cents);
  }
  return net;
}

/** Greedy: largest debtor pays largest creditor until everyone is square. */
export function simplify(net: Map<string, number>): { from: string; to: string; cents: number }[] {
  const side = (sign: 1 | -1) =>
    [...net].filter(([, c]) => c * sign > 0).map(([u, c]) => ({ u, c: c * sign })).sort((a, b) => b.c - a.c || a.u.localeCompare(b.u));
  const debt = side(-1);
  const credit = side(1);
  const out = [];
  while (debt.length && credit.length) {
    const d = debt[0];
    const c = credit[0];
    const cents = Math.min(d.c, c.c);
    out.push({ from: d.u, to: c.u, cents });
    d.c -= cents;
    c.c -= cents;
    if (!d.c) debt.shift();
    if (!c.c) credit.shift();
    debt.sort((a, b) => b.c - a.c);
    credit.sort((a, b) => b.c - a.c);
  }
  return out;
}

/** "12.3" -> 1230 without floating point. null if not money. */
export function parseMoney(s: string): number | null {
  const m = /^\s*(-)?\$?\s*(\d{0,9})(?:\.(\d{0,2}))?\s*$/.exec(s.replace(/,/g, ""));
  if (!m || (!m[2] && !m[3])) return null;
  const c = Number(m[2] || 0) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  return m[1] ? 0 - c : c;
}

export const centsToInput = (c: number) => (c / 100).toFixed(2);

export function money(cents: number, currency = "CAD"): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(cents / 100);
}
