import Link from "next/link";
import { Empty, Section, dateLabel } from "@/components/ui";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";

export default async function Transactions({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const all = await everything();
  const { group } = await searchParams;
  const picked = all.groups.find((g) => g.id === group);
  const bills = all.expenses.filter((e) => !picked || e.group_id === picked.id);
  const paid = all.settlements.filter((s) => !picked || s.group_id === picked.id);
  const chip = (href: string, on: boolean, text: string) => <Link key={href} href={href} aria-current={on || undefined} className={`btn btn-sm shrink-0 ${on ? "" : "btn-line"}`}>{text}</Link>;

  return (
    <>
      <div>
        <h1>Transactions</h1>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {chip("/admin/transactions", !picked, "All groups")}
          {all.groups.map((g) => chip(`/admin/transactions?group=${g.id}`, picked?.id === g.id, g.name))}
        </div>
      </div>
      <Section title={`Bills (${bills.length})`}>
        <p className="mb-2 text-sm text-soft">Open a bill to change items, prices or who shares them.</p>
        <div className="rows">
          {bills.map((e) => {
            const g = all.group(e.group_id);
            return (
              <Link key={e.id} href={`/admin/bills/${e.id}`} className="row">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{e.store}</span>
                  <span className="block text-sm text-soft">{dateLabel(e.expense_date)}, {g.name}{e.settled_locked && ", locked"}</span>
                  <span className="block text-sm text-soft">{e.expense_shares.map((s) => `${all.name(s.user_id)} ${money(s.share_cents, g.currency)}`).join(", ")}</span>
                </span>
                <span className="num font-bold">{money(e.total_cents, g.currency)}</span>
              </Link>
            );
          })}
          {!bills.length && <Empty>No bills yet.</Empty>}
        </div>
      </Section>
      <Section title={`Payments (${paid.length})`}>
        <div className="rows">
          {paid.map((s) => {
            const g = all.group(s.group_id);
            return (
              <div key={s.id} className="row">
                <span><span className="block font-semibold">{all.name(s.from_user)} paid {all.name(s.to_user)}</span>
                  <span className="text-sm text-soft">{dateLabel(s.created_at.slice(0, 10))}, {s.method}, {g.name}</span></span>
                <span className="num font-bold">{money(s.amount_cents, g.currency)}</span>
              </div>
            );
          })}
          {!paid.length && <Empty>No payments recorded yet.</Empty>}
        </div>
      </Section>
      <a href="/api/export?scope=all" className="btn btn-line w-full">Download all bills (CSV)</a>
    </>
  );
}
