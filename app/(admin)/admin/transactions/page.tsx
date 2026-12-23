import Link from "next/link";
import { DataTable, type TableRow } from "@/components/data-table";
import { dateLabel } from "@/components/ui";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";

export default async function Transactions({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const all = await everything();
  const { group } = await searchParams;
  const month = (d: string) => new Date(`${d.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
  const list = (pairs: [string, number][], c: string) => pairs.map(([u, v]) => `${all.name(u)} ${money(v, c)}`).join(", ");

  const rows: TableRow[] = [
    ...all.expenses.map((e) => {
      const g = all.group(e.group_id);
      const who = list(e.expense_shares.map((s) => [s.user_id, s.share_cents]), g.currency);
      const paid = list(e.expense_payments.map((p) => [p.user_id, p.amount_cents]), g.currency);
      const status = e.settled_locked ? "Locked" : "Open";
      return {
        id: e.id,
        search: `${e.store} ${e.category} ${g.name} ${who} ${paid}`,
        tags: { type: "Bill", group: g.id, month: e.expense_date.slice(0, 7), status },
        sort: [e.expense_date, "Bill", e.store, g.name, who, paid, e.total_cents, status],
        cells: [dateLabel(e.expense_date), "Bill",
          <Link key="l" href={`/admin/bills/${e.id}`} className="font-semibold text-link underline underline-offset-4">{e.store}</Link>,
          g.name, who, paid, money(e.total_cents, g.currency), status],
      };
    }),
    ...all.settlements.map((s) => {
      const g = all.group(s.group_id);
      const date = s.created_at.slice(0, 10);
      const what = `${all.name(s.from_user)} paid ${all.name(s.to_user)}`;
      return {
        id: s.id,
        search: `${what} ${s.method} ${g.name}`,
        tags: { type: "Payment", group: g.id, month: date.slice(0, 7), status: "Paid" },
        sort: [date, "Payment", what, g.name, all.name(s.to_user), all.name(s.from_user), s.amount_cents, "Paid"],
        cells: [dateLabel(date), "Payment", <span key="w">{what} <span className="text-soft">({s.method})</span></span>,
          g.name, all.name(s.to_user), all.name(s.from_user), money(s.amount_cents, g.currency), "Paid"],
      };
    }),
  ];
  const months = [...new Set(rows.map((r) => r.tags.month))].sort().reverse();

  return (
    <>
      <div>
        <h1>Transactions</h1>
        <p className="mt-3 text-soft">Open a bill to change its items, prices or who shares them.</p>
      </div>
      <DataTable key={group ?? "all"} noun="transactions" rows={rows} initial={group ? { group } : {}}
        filters={[
          { key: "type", label: "Type", options: [{ value: "Bill", label: "Bills" }, { value: "Payment", label: "Payments" }] },
          { key: "group", label: "Group", options: all.groups.map((g) => ({ value: g.id, label: g.name })) },
          { key: "month", label: "Month", options: months.map((m) => ({ value: m, label: month(m) })) },
          { key: "status", label: "Status", options: ["Open", "Locked", "Paid"].map((v) => ({ value: v, label: v })) },
        ]}
        columns={[{ label: "Date" }, { label: "Type" }, { label: "What" }, { label: "Group" }, { label: "For" }, { label: "Paid by" }, { label: "Amount", right: true }, { label: "Status" }]} />
      <a href="/api/export?scope=all" className="btn btn-line">Download all bills (CSV)</a>
    </>
  );
}
