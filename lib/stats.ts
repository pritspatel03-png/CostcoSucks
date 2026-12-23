// "My Stats": everything here is the signed-in person's own share.
import { allocate } from "./calculations.ts";

export type StatRow = {
  date: string; store: string; currency: string;
  share: number; paid: number;
  items: { category: string; cents: number }[];
};

export const prevMonth = (m: string) => new Date(Date.parse(`${m}-15`) - 30 * 864e5).toISOString().slice(0, 7);

export function summarize(rows: StatRow[], month: string) {
  const months = [month];
  while (months.length < 6) months.unshift(prevMonth(months[0]));
  const byMonth = months.map((m) => ({ month: m, cents: rows.filter((r) => r.date.startsWith(m)).reduce((a, r) => a + r.share, 0) }));
  const top = (map: Map<string, number>) => [...map].map(([name, cents]) => ({ name, cents })).filter((x) => x.cents > 0).sort((a, b) => b.cents - a.cents);
  const category = new Map<string, number>();
  const store = new Map<string, number>();
  for (const r of rows) {
    store.set(r.store, (store.get(r.store) ?? 0) + r.share);
    // Spread tax and tip over my own items so categories add up to my share.
    const extra = r.items.length ? allocate(r.share - r.items.reduce((a, i) => a + i.cents, 0), r.items.map((i) => i.cents)) : [];
    r.items.forEach((i, n) => category.set(i.category, (category.get(i.category) ?? 0) + i.cents + extra[n]));
  }
  return {
    byMonth,
    thisMonth: byMonth[5].cents,
    lastMonth: byMonth[4].cents,
    share: rows.reduce((a, r) => a + r.share, 0),
    paid: rows.reduce((a, r) => a + r.paid, 0),
    categories: top(category),
    stores: top(store).slice(0, 6),
  };
}
