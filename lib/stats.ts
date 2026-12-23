// "My Stats": everything here is the signed-in person's own share.
import { allocate } from "./calculations.ts";

export type StatRow = {
  date: string; store: string; currency: string;
  share: number; paid: number;
  items: { category: string; cents: number }[];
};

export const prevMonth = (m: string) => new Date(Date.parse(`${m}-15`) - 30 * 864e5).toISOString().slice(0, 7);

function byCategory(rows: StatRow[]) {
  const out = new Map<string, number>();
  for (const r of rows) {
    // Spread tax and tip over my own items so categories add up to my share.
    const extra = r.items.length ? allocate(r.share - r.items.reduce((a, i) => a + i.cents, 0), r.items.map((i) => i.cents)) : [];
    r.items.forEach((i, n) => out.set(i.category, (out.get(i.category) ?? 0) + i.cents + extra[n]));
  }
  return out;
}

/** "15% up", "8% down"; nothing to compare against when last month had none. */
export function trend(now: number, before: number): string {
  if (!before) return now ? "new this month" : "no change";
  const pct = Math.round(((now - before) / before) * 100);
  return pct ? `${Math.abs(pct)}% ${pct > 0 ? "up" : "down"}` : "no change";
}

export function summarize(rows: StatRow[], month: string) {
  const months = [month];
  while (months.length < 6) months.unshift(prevMonth(months[0]));
  const byMonth = months.map((m) => ({ month: m, cents: rows.filter((r) => r.date.startsWith(m)).reduce((a, r) => a + r.share, 0) }));
  const top = (map: Map<string, number>) => [...map].map(([name, cents]) => ({ name, cents })).filter((x) => x.cents > 0).sort((a, b) => b.cents - a.cents);
  const store = new Map<string, number>();
  for (const r of rows) store.set(r.store, (store.get(r.store) ?? 0) + r.share);
  const category = byCategory(rows);
  const now = byCategory(rows.filter((r) => r.date.startsWith(months[5])));
  const before = byCategory(rows.filter((r) => r.date.startsWith(months[4])));
  const changes = [...new Set([...now.keys(), ...before.keys()])]
    .map((name) => ({ name, now: now.get(name) ?? 0, before: before.get(name) ?? 0 }))
    .filter((c) => c.now > 0 || c.before > 0)
    .sort((a, b) => b.now - a.now || b.before - a.before);
  return {
    byMonth,
    thisMonth: byMonth[5].cents,
    lastMonth: byMonth[4].cents,
    share: rows.reduce((a, r) => a + r.share, 0),
    paid: rows.reduce((a, r) => a + r.paid, 0),
    categories: top(category),
    changes,
    stores: top(store).slice(0, 6),
  };
}
