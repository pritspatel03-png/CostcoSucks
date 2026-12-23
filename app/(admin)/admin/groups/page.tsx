import Link from "next/link";
import { DataTable, type TableRow } from "@/components/data-table";
import { Form } from "@/components/form";
import { dateLabel } from "@/components/ui";
import { deleteAnyGroup } from "@/lib/actions/admin";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";

export default async function AdminGroups() {
  const all = await everything();
  const rows: TableRow[] = all.groups.map((g) => {
    const members = g.group_members.filter((m) => m.status === "active").map((m) => all.name(m.user_id));
    const bills = all.expenses.filter((e) => e.group_id === g.id);
    const total = bills.reduce((a, e) => a + e.total_cents, 0);
    const status = g.archived ? "Archived" : "Active";
    return {
      id: g.id,
      search: `${g.name} ${all.name(g.owner_id)} ${members.join(" ")}`,
      tags: { status, currency: g.currency },
      sort: [g.name, all.name(g.owner_id), members.length, bills.length, total, status, g.created_at, ""],
      cells: [
        <span key="n" className="font-semibold">{g.name}</span>,
        all.name(g.owner_id),
        <div key="m">{members.length}<div className="text-soft">{members.join(", ")}</div></div>,
        <Link key="b" href={`/admin/transactions?group=${g.id}`} className="text-link underline underline-offset-4">{bills.length}</Link>,
        money(total, g.currency),
        status,
        dateLabel(g.created_at.slice(0, 10)),
        <details key="d" className="min-w-44">
          <summary className="link">Delete</summary>
          <Form action={deleteAnyGroup} className="space-y-2">
            <input type="hidden" name="groupId" value={g.id} />
            <p className="text-soft">Erases {bills.length} {bills.length === 1 ? "bill" : "bills"} and all payments. Can&apos;t be undone.</p>
            <label className="block"><span className="label">Type {g.name}</span><input className="input !min-h-11" name="confirm" autoComplete="off" required /></label>
            <button className="btn btn-sm w-full">Delete for good</button>
          </Form>
        </details>,
      ],
    };
  });
  const options = (values: string[]) => values.map((v) => ({ value: v, label: v }));
  return (
    <>
      <h1>Groups</h1>
      <DataTable noun="groups" rows={rows} start={{ column: 0, down: false }}
        filters={[{ key: "status", label: "Status", options: options(["Active", "Archived"]) }, { key: "currency", label: "Currency", options: options(all.currencies) }]}
        columns={[{ label: "Group" }, { label: "Owner" }, { label: "People", right: false }, { label: "Bills", right: true }, { label: "Total", right: true }, { label: "Status" }, { label: "Created" }, { label: "Actions", sort: false }]} />
    </>
  );
}
