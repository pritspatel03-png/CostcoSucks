import Link from "next/link";
import { Empty } from "@/components/ui";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";

export default async function AdminGroups() {
  const all = await everything();
  return (
    <>
      <h1>Groups</h1>
      <div className="rows">
        {all.groups.map((g) => {
          const active = g.group_members.filter((m) => m.status === "active");
          const bills = all.expenses.filter((e) => e.group_id === g.id);
          return (
            <div key={g.id} className="py-4">
              <p className="font-display text-xl font-bold">{g.name}{g.archived && " (archived)"}</p>
              <p className="text-sm text-soft">Owner {all.name(g.owner_id)}. {active.map((m) => all.name(m.user_id)).join(", ")}</p>
              <p className="num font-semibold">{bills.length} {bills.length === 1 ? "bill" : "bills"}, {money(bills.reduce((a, e) => a + e.total_cents, 0), g.currency)}</p>
              <div className="flex gap-5">
                <Link className="link" href={`/admin/transactions?group=${g.id}`}>See bills</Link>
                {active.some((m) => m.user_id === all.me.id) && <Link className="link" href={`/groups/${g.id}`}>Manage group</Link>}
              </div>
            </div>
          );
        })}
        {!all.groups.length && <Empty>No groups yet.</Empty>}
      </div>
    </>
  );
}
