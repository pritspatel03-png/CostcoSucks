// A saved bill turned back into the editor's starting values.
import type { Initial } from "@/components/editor";
import { allocate, type SplitMode } from "./calculations";

export type SavedBill = {
  id: string; store: string; expense_date: string; purchase_time?: string | null; category: string;
  tax_cents: number; tip_cents: number; discount_cents: number; total_cents: number;
  expense_payments: { user_id: string; amount_cents: number }[];
  expense_items: { name: string; qty: number; price_cents: number; category: string; taxable: boolean | null; item_splits: { user_id: string; share_cents: number }[] }[];
};

export function editorStart(e: SavedBill, members: { id: string; name: string; status: string }[]) {
  const onBill = new Set([...e.expense_payments.map((p) => p.user_id), ...e.expense_items.flatMap((i) => i.item_splits.map((s) => s.user_id))]);
  const people = members.filter((m) => m.status === "active" || onBill.has(m.id));
  const order = people.map((p) => p.id);
  const initial: Initial = {
    id: e.id, store: e.store, date: e.expense_date, time: e.purchase_time, category: e.category, tax: e.tax_cents, tip: e.tip_cents, discount: e.discount_cents, total: e.total_cents,
    payments: e.expense_payments.map((p) => ({ user: p.user_id, cents: p.amount_cents })),
    items: e.expense_items.map((i) => {
      const splits = [...i.item_splits].sort((a, b) => order.indexOf(a.user_id) - order.indexOf(b.user_id));
      const equal = allocate(i.price_cents, splits.map(() => 1));
      const mode: SplitMode = splits.every((s, n) => s.share_cents === equal[n]) ? "equal" : "custom";
      return { name: i.name, qty: Number(i.qty), price: i.price_cents, category: i.category, taxable: i.taxable, mode,
        users: splits.map((s) => s.user_id), values: Object.fromEntries(splits.map((s) => [s.user_id, s.share_cents])) };
    }),
  };
  return { people, initial };
}
