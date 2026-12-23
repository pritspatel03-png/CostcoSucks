import "server-only";
import { requireAdmin } from "./auth";
import { allRows, payments, shares, EXPENSE_COLUMNS, type Expense } from "./data";
import type { Bill, Payment } from "./overview";
import { admin, must } from "./supabase/server";

type Row = Expense & { created_at: string; expense_items: { category: string; price_cents: number }[] };

/** Everything, across every group. Admin only: checked here, not just in the layout. */
export async function everything() {
  const me = await requireAdmin();
  const sb = admin();
  const [people, groups, expenses, settlements] = await Promise.all([
    sb.from("profiles").select("id, name, email, active, platform_role, created_at").order("created_at").then(must),
    sb.from("groups").select("id, name, currency, archived, owner_id, created_at, group_members(user_id, status)").order("created_at").then(must),
    allRows<Row>((a, b) => sb.from("expenses").select(`${EXPENSE_COLUMNS}, expense_items(category, price_cents)`).is("deleted_at", null)
      .order("expense_date", { ascending: false }).order("id").range(a, b)),
    allRows<{ id: string; group_id: string; from_user: string; to_user: string; amount_cents: number; method: string; created_at: string }>((a, b) =>
      sb.from("settlements").select("*").order("created_at", { ascending: false }).order("id").range(a, b)),
  ]);
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "Former member";
  const group = (id: string) => groups.find((g) => g.id === id)!;
  const bills = (currency: string): Bill[] => expenses.filter((e) => group(e.group_id).currency === currency).map((e) => ({
    group: e.group_id, store: e.store, date: e.expense_date, total: e.total_cents,
    items: e.expense_items.map((i) => ({ category: i.category, cents: i.price_cents })), payments: payments(e), shares: shares(e),
  }));
  const paymentsIn = (currency: string): Payment[] => settlements.filter((s) => group(s.group_id).currency === currency)
    .map((s) => ({ group: s.group_id, from: s.from_user, to: s.to_user, cents: s.amount_cents }));
  const currencies = [...new Set(groups.map((g) => g.currency))];
  if (!currencies.length) currencies.push("CAD");
  return { me, people, groups, expenses, settlements, name, group, bills, paymentsIn, currencies };
}
