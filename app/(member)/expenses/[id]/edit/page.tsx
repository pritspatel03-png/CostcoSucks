import { notFound, redirect } from "next/navigation";
import { Editor, type Initial } from "@/components/editor";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { allocate, type SplitMode } from "@/lib/calculations";
import { today } from "@/lib/config";
import { members } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const { data: e } = await (await db()).from("expenses")
    .select("*, groups(currency, categories), expense_items(*, item_splits(user_id, share_cents)), expense_payments(user_id, amount_cents)")
    .eq("id", id).is("deleted_at", null).order("position", { referencedTable: "expense_items" }).maybeSingle();
  if (!e) notFound();
  if (e.settled_locked) redirect(`/expenses/${id}`);
  const all = await members(e.group_id);
  const onBill = new Set<string>([...e.expense_payments.map((p: { user_id: string }) => p.user_id),
    ...e.expense_items.flatMap((i: { item_splits: { user_id: string }[] }) => i.item_splits.map((s) => s.user_id))]);
  const people = all.filter((m) => m.status === "active" || onBill.has(m.id));
  const order = people.map((p) => p.id);

  const initial: Initial = {
    id, store: e.store, date: e.expense_date, category: e.category, tax: e.tax_cents, tip: e.tip_cents, discount: e.discount_cents, total: e.total_cents,
    payments: e.expense_payments.map((p: { user_id: string; amount_cents: number }) => ({ user: p.user_id, cents: p.amount_cents })),
    items: e.expense_items.map((i: { name: string; qty: number; price_cents: number; category: string; taxable: boolean | null; item_splits: { user_id: string; share_cents: number }[] }) => {
      const splits = [...i.item_splits].sort((a, b) => order.indexOf(a.user_id) - order.indexOf(b.user_id));
      const equal = allocate(i.price_cents, splits.map(() => 1));
      const mode: SplitMode = splits.every((s, n) => s.share_cents === equal[n]) ? "equal" : "custom";
      return { name: i.name, qty: Number(i.qty), price: i.price_cents, category: i.category, taxable: i.taxable, mode,
        users: splits.map((s) => s.user_id), values: Object.fromEntries(splits.map((s) => [s.user_id, s.share_cents])) };
    }),
  };

  return (
    <Screen title="Edit bill" back={`/expenses/${id}`} lead="Shares are worked out again when you save.">
      <Editor groupId={e.group_id} currency={e.groups.currency} categories={e.groups.categories} people={people} me={me.id} today={today()} initial={initial} />
    </Screen>
  );
}
