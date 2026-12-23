import Link from "next/link";
import { LinkSpinner } from "@/components/pending";
import { Donut, Months } from "@/components/charts";
import { Empty, Screen, Section } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { money, simplify } from "@/lib/calculations";
import { today } from "@/lib/config";
import { allRows, groupNet, myGroups } from "@/lib/data";
import { summarize, trend, type StatRow } from "@/lib/stats";
import { db } from "@/lib/supabase/server";

export default async function Stats({ searchParams }: { searchParams: Promise<{ group?: string; currency?: string }> }) {
  const me = await requireUser();
  const q = await searchParams;
  const groups = await myGroups(me.id);
  const picked = groups.find((g) => g.id === q.group);
  const currencies = [...new Set(groups.map((g) => g.currency))];
  const currency = picked?.currency ?? (currencies.includes(q.currency ?? "") ? q.currency! : (currencies[0] ?? "CAD"));
  const inScope = picked ? [picked] : groups.filter((g) => g.currency === currency);
  const ids = inScope.map((g) => g.id);
  const sb = await db();

  // Filtered to my own user id, so nobody else's share is ever read into this page.
  type Row = { expense_date: string; store: string; expense_shares: { share_cents: number }[]; expense_payments: { amount_cents: number }[]; expense_items: { category: string; item_splits: { share_cents: number }[] }[] };
  const data = ids.length
    ? await allRows<Row>((a, b) => sb.from("expenses")
        .select("expense_date, store, expense_shares(share_cents), expense_payments(amount_cents), expense_items(category, item_splits(share_cents))")
        .in("group_id", ids).is("deleted_at", null)
        .eq("expense_shares.user_id", me.id).eq("expense_payments.user_id", me.id).eq("expense_items.item_splits.user_id", me.id)
        .order("id").range(a, b))
    : [];
  const rows: StatRow[] = data.map((e) => ({
    date: e.expense_date, store: e.store, currency,
    share: e.expense_shares[0]?.share_cents ?? 0,
    paid: e.expense_payments[0]?.amount_cents ?? 0,
    items: e.expense_items.filter((i) => i.item_splits.length).map((i) => ({ category: i.category, cents: i.item_splits[0].share_cents })),
  }));
  const s = summarize(rows, today().slice(0, 7));
  const debts = (await Promise.all(ids.map(groupNet))).flatMap((n) => simplify(n));
  const owedToMe = debts.filter((d) => d.to === me.id).reduce((a, d) => a + d.cents, 0);
  const iOwe = debts.filter((d) => d.from === me.id).reduce((a, d) => a + d.cents, 0);
  const m = (c: number) => money(c, currency);
  const diff = s.thisMonth - s.lastMonth;
  const chip = (href: string, on: boolean, text: string) => <Link key={href} href={href} aria-current={on || undefined} className={`btn btn-sm shrink-0 ${on ? "" : "btn-line"}`}><LinkSpinner>{text}</LinkSpinner></Link>;

  return (
    <Screen title="My stats" back="/home" lead="Your own share only. The site admin can also see bills and shares.">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5">
        {currencies.length > 1 ? currencies.map((c) => chip(`/stats?currency=${c}`, !picked && currency === c, `All ${c}`)) : chip("/stats", !picked, "All groups")}
        {groups.map((g) => chip(`/stats?group=${g.id}`, picked?.id === g.id, g.name))}
      </div>
      <div>
        <p className="text-soft">Your share this month</p>
        <p className="figure text-6xl">{m(s.thisMonth)}</p>
        <p className="mt-1 font-semibold">{s.lastMonth ? (diff === 0 ? "Same as last month" : `${m(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than last month, ${trend(s.thisMonth, s.lastMonth)}`) : "Nothing last month to compare"}</p>
        <Months data={s.byMonth} currency={currency} />
      </div>
      <dl className="rows">
        {([["My share, all time", s.share], ["I paid at the till", s.paid], ["Owed to me now", owedToMe], ["I owe now", iOwe]] as const).map(([k, v]) => (
          <div key={k} className="row !min-h-14"><dt>{k}</dt><dd className="num text-lg font-bold">{m(v)}</dd></div>
        ))}
      </dl>
      <Section title="Compared with last month">
        {s.changes.length ? (
          <>
            <p className="mb-4 text-sm text-soft">This month so far in solid blue, all of last month underneath.</p>
            <ul className="space-y-5">
              {s.changes.map((c) => {
                const widest = Math.max(...s.changes.flatMap((x) => [x.now, x.before]));
                return (
                  <li key={c.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{c.name}</span>
                      <span className="font-display text-lg font-bold">{trend(c.now, c.before)}</span>
                    </div>
                    <div className="mt-2 h-3 rounded-full bg-raise"><div className="h-3 rounded-full bg-blue" style={{ width: `${(c.now / widest) * 100}%` }} /></div>
                    <div className="mt-1 h-1.5 rounded-full bg-raise"><div className="h-1.5 rounded-full bg-line" style={{ width: `${(c.before / widest) * 100}%` }} /></div>
                    <p className="mt-1 text-sm text-soft">{m(c.now)} now, {m(c.before)} last month</p>
                  </li>
                );
              })}
            </ul>
          </>
        ) : <Empty>Nothing this month or last month yet.</Empty>}
      </Section>
      <Section title="Where it goes">{s.categories.length ? <Donut data={s.categories} currency={currency} /> : <Empty>Add a bill to see categories.</Empty>}</Section>
      <Section title="By store">
        <ul className="space-y-3">
          {s.stores.map((x) => (
            <li key={x.name}>
              <div className="flex justify-between gap-3"><span className="truncate">{x.name}</span><span className="num font-semibold">{m(x.cents)}</span></div>
              <div className="mt-1 h-2 rounded-full bg-raise"><div className="h-2 rounded-full bg-blue" style={{ width: `${(x.cents / s.stores[0].cents) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </Section>
      <a href="/api/export" className="btn btn-line w-full">Download my data (CSV)</a>
    </Screen>
  );
}
