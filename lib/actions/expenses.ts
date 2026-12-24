"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBillRole, requireRole, requireUser, UserError } from "../auth";
import { balances, money, parseMoney, simplify } from "../calculations";
import { ledger } from "../data";
import { buildExpense, type ExpenseInput } from "../expense";
import { notify } from "../mail";
import { admin, must } from "../supabase/server";
import { field, run, type Result } from "./run";

/** Who may change a saved bill: its creator, anyone on it, or a group owner/admin. */
async function editable(expenseId: string) {
  const me = await requireUser();
  const sb = admin();
  const e = must(await sb.from("expenses").select("*, expense_shares(user_id), expense_payments(user_id)").eq("id", expenseId).is("deleted_at", null).single());
  const { role } = await requireBillRole(e.group_id);
  const involved: string[] = [...e.expense_shares, ...e.expense_payments].map((r: { user_id: string }) => r.user_id);
  if (role === "member" && e.created_by !== me.id && !involved.includes(me.id)) throw new UserError("Only people on this bill or a group admin can change it.");
  return { me, role, expense: e, involved };
}

export async function saveExpense(input: ExpenseInput, fromAdmin = false): Promise<Result> {
  return run(async () => {
    const sb = admin();
    const old = input.id ? await editable(input.id) : null;
    if (old?.expense.settled_locked) throw new UserError("This bill is settled and locked. A group admin can unlock it.");
    const groupId = old ? old.expense.group_id : input.groupId;
    const { me } = await requireBillRole(groupId);
    const g = must(await sb.from("groups").select("name, currency, archived").eq("id", groupId).single());
    if (g.archived) throw new UserError("This group is archived.");
    const rows = must(await sb.from("group_members").select("user_id").eq("group_id", groupId).eq("status", "active"));
    const allowed = new Set<string>([...rows.map((r) => r.user_id), ...(old?.involved ?? [])]);
    const payload = buildExpense({ ...input, groupId }, allowed, me.id);

    if (!input.id && !input.allowDuplicate) {
      const { count } = await sb.from("expenses").select("id", { count: "exact", head: true })
        .eq("group_id", groupId).eq("total_cents", payload.total).eq("expense_date", payload.date).is("deleted_at", null);
      if (count) return { duplicate: true, error: "A bill with this date and total is already in this group." };
    }

    const id = must(await sb.rpc("save_expense", { p: payload }));
    // Separate from the save so a database without migration 0002 still saves bills.
    const timed = await sb.from("expenses").update({ purchase_time: payload.time }).eq("id", id);
    if (timed.error) console.error("purchase time not saved:", timed.error.message);
    const others = payload.shares.map((s) => s.user).filter((u) => u !== me.id);
    notify(others, input.id ? "edited" : "expense",
      `${me.name} ${input.id ? "changed" : "added"} ${payload.store}`,
      `${payload.store}, ${money(payload.total, g.currency)} in ${g.name}.`, `/expenses/${id}`);
    revalidatePath("/", "layout");
    redirect(fromAdmin && me.platform_role === "admin" ? `/admin/bills/${id}?saved=1` : `/expenses/${id}`);
  });
}

export async function deleteExpense(_: Result, f: FormData) {
  return run(async () => {
    const { me, expense } = await editable(field(f, "expenseId"));
    if (expense.settled_locked) throw new UserError("Unlock this bill before deleting it.");
    const sb = admin();
    must(await sb.from("expenses").update({ deleted_at: new Date().toISOString() }).eq("id", expense.id));
    must(await sb.from("activity_log").insert({ group_id: expense.group_id, actor_id: me.id, action: "deleted", entity: "expense", entity_id: expense.id, detail_json: { store: expense.store, total: expense.total_cents } }));
    revalidatePath("/", "layout");
    redirect("/expenses");
  });
}

export async function unlockExpense(_: Result, f: FormData) {
  return run(async () => {
    const { me, role, expense } = await editable(field(f, "expenseId"));
    if (role === "member") throw new UserError("Only a group admin can unlock a settled bill.");
    const sb = admin();
    must(await sb.from("expenses").update({ settled_locked: false }).eq("id", expense.id));
    must(await sb.from("activity_log").insert({ group_id: expense.group_id, actor_id: me.id, action: "unlocked", entity: "expense", entity_id: expense.id, detail_json: { store: expense.store } }));
    revalidatePath("/", "layout");
  });
}

export async function recordSettlement(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    const from = field(f, "from");
    const to = field(f, "to");
    const { me, role } = await requireRole(groupId);
    if (role === "member" && me.id !== from && me.id !== to) throw new UserError("Only the two people involved can record this.");
    const cents = parseMoney(field(f, "amount"));
    const sb = admin();
    // Never record more than is actually owed between these two.
    const net = balances(await ledger(sb as never, groupId));
    const max = Math.min(-(net.get(from) ?? 0), net.get(to) ?? 0);
    if (!cents || cents <= 0 || cents > max) throw new UserError(max > 0 ? `Enter an amount up to ${(max / 100).toFixed(2)}.` : "That is already settled.");
    must(await sb.from("settlements").insert({ group_id: groupId, from_user: from, to_user: to, amount_cents: cents, method: field(f, "method").slice(0, 30) || "e-transfer" }));
    must(await sb.from("activity_log").insert({ group_id: groupId, actor_id: me.id, action: "recorded a payment in", entity: "group", detail_json: { total: cents } }));
    // When the whole group is square, older bills lock so history can't drift.
    if (!simplify(balances(await ledger(sb as never, groupId))).length) {
      must(await sb.from("expenses").update({ settled_locked: true }).eq("group_id", groupId).is("deleted_at", null));
    }
    const g = must(await sb.from("groups").select("name, currency").eq("id", groupId).single());
    notify([from, to].filter((u) => u !== me.id), "settled", `Payment recorded in ${g.name}`, `${money(cents, g.currency)} was recorded as paid.`, "/settle");
    revalidatePath("/", "layout");
    return { ok: `Recorded ${money(cents, g.currency)}.` };
  });
}
