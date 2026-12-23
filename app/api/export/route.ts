import { getProfile } from "@/lib/auth";
import { centsToInput } from "@/lib/calculations";
import { allRows, myGroups, names, members, EXPENSE_COLUMNS, type Expense } from "@/lib/data";
import { db } from "@/lib/supabase/server";

// A leading = + - @ would run as a formula in a spreadsheet.
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

/** ?scope=groups (admin) exports whole bills of the admin's own groups. Default: only your own share. */
export async function GET(req: Request) {
  const me = await getProfile();
  if (!me) return new Response("Sign in first.", { status: 401 });
  const whole = new URL(req.url).searchParams.get("scope") === "groups" && me.platform_role === "admin";
  const client = await db();
  const rows = [whole ? ["date", "group", "store", "category", "total", "paid by"] : ["date", "group", "store", "category", "total", "my share", "i paid"]];
  for (const g of await myGroups(me.id)) {
    const who = names(await members(g.id));
    const list = await allRows<Expense>((a, b) => client.from("expenses").select(EXPENSE_COLUMNS).eq("group_id", g.id).is("deleted_at", null).order("expense_date").order("id").range(a, b));
    for (const e of list) {
      const share = e.expense_shares.find((s) => s.user_id === me.id)?.share_cents ?? 0;
      const paid = e.expense_payments.find((p) => p.user_id === me.id)?.amount_cents ?? 0;
      const base = [e.expense_date, g.name, e.store, e.category, centsToInput(e.total_cents)];
      if (whole) rows.push([...base, e.expense_payments.map((p) => `${who(p.user_id)} ${centsToInput(p.amount_cents)}`).join("; ")]);
      else if (share || paid) rows.push([...base, centsToInput(share), centsToInput(paid)]);
    }
  }
  return new Response(rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="costosucks-${whole ? "groups" : "mine"}.csv"` },
  });
}
