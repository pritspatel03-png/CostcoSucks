import "server-only";
import { balances, type Ledger, type Share } from "./calculations";
import { db, must } from "./supabase/server";

export type Group = { id: string; name: string; currency: string; categories: string[]; owner_id: string; archived: boolean };
export type Member = { id: string; name: string; role: "owner" | "admin" | "member"; status: "active" | "removed" };
export type Expense = {
  id: string; group_id: string; store: string; expense_date: string; category: string;
  subtotal_cents: number; tax_cents: number; tip_cents: number; discount_cents: number; total_cents: number;
  receipt_path: string | null; created_by: string; settled_locked: boolean;
  expense_payments: { user_id: string; amount_cents: number }[];
  expense_shares: { user_id: string; share_cents: number }[];
};

export const EXPENSE_COLUMNS = "*, expense_payments(user_id, amount_cents), expense_shares(user_id, share_cents)";

export async function myGroups(userId: string): Promise<Group[]> {
  const rows = must(await (await db()).from("group_members").select("groups(*)").eq("user_id", userId).eq("status", "active"));
  return (rows.map((r) => r.groups) as unknown as Group[]).sort((a, b) => a.name.localeCompare(b.name));
}

export async function members(groupId: string): Promise<Member[]> {
  const rows = must(await (await db()).from("group_members").select("user_id, role, status, profiles(name)").eq("group_id", groupId).order("joined_at"));
  return rows.map((r) => ({ id: r.user_id, role: r.role, status: r.status, name: (r.profiles as unknown as { name: string } | null)?.name ?? "Former member" }));
}

export const names = (list: { id: string; name: string }[]) => (id: string) => list.find((m) => m.id === id)?.name ?? "Former member";

export const payments = (e: Expense): Share[] => e.expense_payments.map((p) => ({ user: p.user_id, cents: p.amount_cents }));
export const shares = (e: Expense): Share[] => e.expense_shares.map((s) => ({ user: s.user_id, cents: s.share_cents }));

/** Everything balances are computed from. Pages of 1000 so long histories are not cut off. */
export async function allRows<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await query(from, from + 999)) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

export async function ledger(client: Awaited<ReturnType<typeof db>>, groupId: string): Promise<Ledger> {
  const [expenses, settled] = await Promise.all([allRows<Expense>((a, b) =>
    client.from("expenses").select(EXPENSE_COLUMNS).eq("group_id", groupId).is("deleted_at", null).order("id").range(a, b)),
  allRows<{ from_user: string; to_user: string; amount_cents: number }>((a, b) =>
    client.from("settlements").select("from_user, to_user, amount_cents").eq("group_id", groupId).order("id").range(a, b))]);
  return {
    expenses: expenses.map((e) => ({ payments: payments(e), shares: shares(e) })),
    settlements: settled.map((s) => ({ from: s.from_user, to: s.to_user, cents: s.amount_cents })),
  };
}

export async function groupNet(groupId: string) {
  return balances(await ledger(await db(), groupId));
}

export async function recentExpenses(groupIds: string[], limit: number): Promise<Expense[]> {
  if (!groupIds.length) return [];
  return must(await (await db()).from("expenses").select(EXPENSE_COLUMNS).in("group_id", groupIds).is("deleted_at", null)
    .order("expense_date", { ascending: false }).order("created_at", { ascending: false }).limit(limit)) as Expense[];
}
