import Link from "next/link";
import { Donut, Months } from "@/components/charts";
import { Empty, Section } from "@/components/ui";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { isDeleted } from "@/lib/deleted";
import { overview } from "@/lib/overview";
import { admin } from "@/lib/supabase/server";

export default async function Overview({ searchParams }: { searchParams: Promise<{ currency?: string }> }) {
  const all = await everything();
  const picked = (await searchParams).currency;
  const currency = all.currencies.includes(picked ?? "") ? picked! : all.currencies[0];
  const bills = all.bills(currency);
  const o = overview(bills, all.paymentsIn(currency), today().slice(0, 7));
  const m = (c: number) => money(c, currency);
  const { count: scans } = await admin().from("scan_log").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 864e5).toISOString());
  const groupName = (id: string) => all.group(id).name;

  const ranked = (title: string, rows: { name: string; cents: number }[], label: (n: string) => string) => (
    <Section title={title}>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between gap-3"><span className="truncate">{label(r.name)}</span><span className="num font-semibold">{m(r.cents)}</span></div>
              <div className="mt-1 h-2 rounded-full bg-raise"><div className="h-2 rounded-full bg-blue" style={{ width: `${(r.cents / rows[0].cents) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : <Empty>No bills yet.</Empty>}
    </Section>
  );

  return (
    <>
      <div>
        <h1>Overview</h1>
        {all.currencies.length > 1 && (
          <div className="mt-4 flex gap-2">{all.currencies.map((c) => <Link key={c} href={`/admin?currency=${c}`} className={`btn btn-sm ${c === currency ? "" : "btn-line"}`}>{c}</Link>)}</div>
        )}
        <p className="mt-6 text-soft">Spent, all time</p>
        <p className="figure text-6xl sm:text-7xl">{m(o.spent)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {([["Still owed", m(o.outstanding)], ["Paid back", m(o.settled)], ["Bills", bills.length], ["People", all.people.filter((u) => !isDeleted(u.email)).length], ["Groups", all.groups.length], ["Scans today", scans ?? 0]] as const).map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-3xl bg-raise p-4"><dt className="text-sm text-soft">{k}</dt><dd className="figure break-words text-2xl sm:text-3xl">{v}</dd></div>
        ))}
      </dl>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-x-12 [&>section]:min-w-0">
      <Section title="By month"><Months data={o.byMonth} currency={currency} label="Spent" /></Section>
      <Section title="By category">{o.categories.length ? <Donut data={o.categories} currency={currency} /> : <Empty>No bills yet.</Empty>}</Section>
      {ranked("Each person's share", o.shares, all.name)}
      {ranked("Who paid at the till", o.paid, all.name)}
      {ranked("By group", o.groups, groupName)}
      {ranked("By store", o.stores, (n) => n)}
      </div>
    </>
  );
}
