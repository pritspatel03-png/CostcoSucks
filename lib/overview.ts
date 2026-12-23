// Admin totals across every group, one currency at a time. Pure.
import { allocate, balances, simplify, type Share } from "./calculations.ts";
import { prevMonth } from "./stats.ts";

export type Bill = { group: string; store: string; date: string; total: number; items: { category: string; cents: number }[]; payments: Share[]; shares: Share[] };
export type Payment = { group: string; from: string; to: string; cents: number };

export function overview(bills: Bill[], payments: Payment[], month: string) {
  const months = [month];
  while (months.length < 6) months.unshift(prevMonth(months[0]));
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const [category, store, group, share, paid] = [0, 1, 2, 3, 4].map(() => new Map<string, number>());
  for (const b of bills) {
    add(store, b.store, b.total);
    add(group, b.group, b.total);
    for (const s of b.shares) add(share, s.user, s.cents);
    for (const p of b.payments) add(paid, p.user, p.cents);
    // Tax and tip follow the items, so categories add up to the total spent.
    const extra = b.items.length ? allocate(b.total - b.items.reduce((a, i) => a + i.cents, 0), b.items.map((i) => i.cents)) : [];
    b.items.forEach((i, n) => add(category, i.category, i.cents + extra[n]));
  }
  // Debts are worked out inside each group, never netted across groups.
  let outstanding = 0;
  const net = new Map<string, number>();
  for (const g of new Set([...bills, ...payments].map((x) => x.group))) {
    const n = balances({ expenses: bills.filter((b) => b.group === g), settlements: payments.filter((p) => p.group === g) });
    for (const [u, c] of n) add(net, u, c);
    outstanding += simplify(n).reduce((a, d) => a + d.cents, 0);
  }
  const top = (m: Map<string, number>) => [...m].map(([name, cents]) => ({ name, cents })).filter((x) => x.cents > 0).sort((a, b) => b.cents - a.cents);
  return {
    byMonth: months.map((m) => ({ month: m, cents: bills.filter((b) => b.date.startsWith(m)).reduce((a, b) => a + b.total, 0) })),
    spent: bills.reduce((a, b) => a + b.total, 0),
    settled: payments.reduce((a, p) => a + p.cents, 0),
    outstanding,
    categories: top(category), stores: top(store).slice(0, 8), groups: top(group), shares: top(share), paid: top(paid), share, paidBy: paid, net,
  };
}
