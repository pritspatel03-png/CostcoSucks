import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { buildExpense } from "@/lib/expense";
import { sendMail } from "@/lib/mail";
import { admin, must } from "@/lib/supabase/server";

export const maxDuration = 300;

// Daily: post due recurring bills; on Mondays, email each person their own week.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const sb = admin();
  const date = today();
  const month = date.slice(0, 7);
  let posted = 0;

  const due = must(await sb.from("recurring_expenses").select("*, groups(archived)").eq("active", true).lte("day_of_month", Number(date.slice(8))));
  for (const r of due) {
    if (r.groups?.archived || r.last_run?.startsWith(month)) continue;
    const active = must(await sb.from("group_members").select("user_id").eq("group_id", r.group_id).eq("status", "active")).map((m) => m.user_id);
    const users = (r.split_json.userIds as string[]).filter((u) => active.includes(u));
    if (!users.length || !active.includes(r.split_json.payerId)) continue;
    // Claim the month before posting, so two overlapping runs can't post the bill twice.
    const claimed = must(await sb.from("recurring_expenses").update({ last_run: date }).eq("id", r.id)
      .or(`last_run.is.null,last_run.lt.${month}-01`).select("id"));
    if (!claimed.length) continue;
    try {
      const payload = buildExpense({
        groupId: r.group_id, store: r.name, date, category: "Utilities", tax: 0, tip: 0, discount: 0, total: r.amount_cents,
        items: [{ name: r.name, qty: 1, price: r.amount_cents, category: "Utilities", taxable: null, users, mode: "equal", values: {} }],
        payments: [{ user: r.split_json.payerId, cents: r.amount_cents }],
      }, new Set(active), r.split_json.payerId);
      must(await sb.rpc("save_expense", { p: payload }));
      posted++;
    } catch (e) {
      await sb.from("recurring_expenses").update({ last_run: r.last_run }).eq("id", r.id);
      console.error("recurring failed", r.id, e instanceof Error ? e.message : e);
    }
  }

  let mailed = 0;
  const { data: s } = await sb.from("site_settings").select("email_enabled").single();
  if (s?.email_enabled && new Date(`${date}T12:00:00Z`).getUTCDay() === 1) {
    const since = new Date(Date.parse(date) - 7 * 864e5).toISOString().slice(0, 10);
    const rows = must(await sb.from("expense_shares").select("user_id, share_cents, expenses!inner(expense_date, deleted_at, groups(currency)), profiles(email, notify, active)")
      .gte("expenses.expense_date", since).lt("expenses.expense_date", date).is("expenses.deleted_at", null)) as unknown as {
      user_id: string; share_cents: number; expenses: { groups: { currency: string } }; profiles: { email: string; notify: Record<string, boolean>; active: boolean };
    }[];
    const per = new Map<string, { email: string; totals: Map<string, number> }>();
    for (const r of rows) {
      if (!r.profiles.active || r.profiles.notify?.weekly === false) continue;
      const p = per.get(r.user_id) ?? { email: r.profiles.email, totals: new Map() };
      const c = r.expenses.groups.currency;
      p.totals.set(c, (p.totals.get(c) ?? 0) + r.share_cents);
      per.set(r.user_id, p);
    }
    for (const p of per.values()) {
      const text = [...p.totals].map(([c, v]) => `${money(v, c)} ${c}`).join(", ");
      if (await sendMail(p.email, "Your week on costosucks", `Your share over the last 7 days: ${text}.`)) mailed++;
    }
  }
  return Response.json({ posted, mailed });
}
