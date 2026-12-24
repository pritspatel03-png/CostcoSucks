import Link from "next/link";
import { LinkSpinner } from "@/components/pending";
import { Empty, ExpenseRow, Screen, Section, dateLabel } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { clock, compact, isMonth, monthGrid, shiftMonth } from "@/lib/calendar";
import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { allRows, myGroups } from "@/lib/data";
import { db } from "@/lib/supabase/server";

type Row = { id: string; group_id: string; store: string; expense_date: string; total_cents: number; purchase_time?: string | null;
  expense_shares: { share_cents: number }[]; expense_payments: { profiles: { name: string } | null }[] };

export default async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string; day?: string; currency?: string }> }) {
  const me = await requireUser();
  const q = await searchParams;
  const groups = await myGroups(me.id);
  const currencies = [...new Set(groups.map((g) => g.currency))];
  const currency = currencies.includes(q.currency ?? "") ? q.currency! : (currencies[0] ?? "CAD");
  const ids = groups.filter((g) => g.currency === currency).map((g) => g.id);
  const now = today();
  const month = isMonth(q.month) ? q.month : now.slice(0, 7);
  const sb = await db();

  // Only my own share is selected.
  const bills = ids.length
    ? await allRows<Row>((a, b) => sb.from("expenses").select("*, expense_shares!inner(share_cents), expense_payments(profiles(name))")
        .in("group_id", ids).is("deleted_at", null).eq("expense_shares.user_id", me.id)
        .gte("expense_date", `${month}-01`).lt("expense_date", `${shiftMonth(month, 1)}-01`).order("id").range(a, b))
    : [];
  const perDay = new Map<string, number>();
  for (const e of bills) perDay.set(e.expense_date, (perDay.get(e.expense_date) ?? 0) + e.expense_shares[0].share_cents);
  const max = Math.max(...perDay.values(), 0);
  const total = [...perDay.values()].reduce((a, b) => a + b, 0);

  const cells = monthGrid(month);
  const day = q.day && cells.includes(q.day) ? q.day : month === now.slice(0, 7) ? now : null;
  const picked = bills.filter((e) => e.expense_date === day).sort((a, b) => (a.purchase_time ?? "").localeCompare(b.purchase_time ?? ""));
  const href = (m: string, d?: string) => `/calendar?month=${m}&currency=${currency}${d ? `&day=${d}` : ""}`;
  const name = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
  const arrow = (by: number, label: string, path: string) => (
    <Link href={href(shiftMonth(month, by))} aria-label={label} className="btn btn-line btn-sm !w-11 !px-0">
      <LinkSpinner><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d={path} /></svg></LinkSpinner>
    </Link>
  );

  return (
    <Screen title="Calendar" back="/home" lead="Your share of each day's bills.">
      {currencies.length > 1 && (
        <div className="flex gap-2">{currencies.map((c) => <Link key={c} href={`/calendar?month=${month}&currency=${c}`} className={`btn btn-sm ${c === currency ? "" : "btn-line"}`}><LinkSpinner>{c}</LinkSpinner></Link>)}</div>
      )}
      <div>
        <div className="flex items-center justify-between gap-3">
          {arrow(-1, "Previous month", "m15 5-7 7 7 7")}
          <h2 className="text-center">{name}</h2>
          {arrow(1, "Next month", "m9 5 7 7-7 7")}
        </div>
        <p className="figure mt-5 text-center text-5xl">{money(total, currency)}</p>
        <div className="mt-5 grid grid-cols-7 gap-1 text-center text-xs text-soft" aria-hidden>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const spent = perDay.get(d) ?? 0;
            const heat = spent ? Math.round(30 + (spent / max) * 70) : 0;
            return (
              <Link key={d} href={href(month, d)} scroll={false} aria-current={d === day ? "date" : undefined}
                aria-label={`${dateLabel(d)}: ${spent ? money(spent, currency) : "nothing"}`}
                className={`flex aspect-[4/5] min-w-0 flex-col items-center justify-between rounded-xl py-1.5 ${d === day ? "outline-2 outline-offset-1 outline-ink" : ""} ${d === now ? "font-extrabold underline underline-offset-4" : ""}`}
                style={{ background: spent ? `color-mix(in srgb, var(--blue) ${heat}%, var(--raise))` : "var(--raise)", color: heat > 55 ? "#fff" : undefined }}>
                <LinkSpinner>
                  <span className="text-sm">{Number(d.slice(8))}</span>
                  <span className="num text-[11px] font-bold leading-none">{spent ? compact(spent) : ""}</span>
                </LinkSpinner>
              </Link>
            );
          })}
        </div>
      </div>
      {day && (
        <Section title={`${dateLabel(day)}, ${money(perDay.get(day) ?? 0, currency)}${picked.length > 1 ? ` from ${picked.length} bills` : ""}`}>
          <div className="rows">
            {picked.map((e) => <ExpenseRow key={e.id} id={e.id} store={e.store} date={e.expense_date} total={e.expense_shares[0].share_cents} currency={currency}
              note={[e.purchase_time && clock(e.purchase_time), `${e.expense_payments.map((x) => x.profiles?.name ?? "Former member").join(" and ")} paid`,
                `your share of ${money(e.total_cents, currency)}`].filter(Boolean).join(", ")} />)}
            {!picked.length && <Empty>Nothing on this day.</Empty>}
          </div>
        </Section>
      )}
    </Screen>
  );
}
