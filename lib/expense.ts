import "server-only";
import { billShares, splitItem, totalGap, TOLERANCE, type SplitMode } from "./calculations";
import { UserError } from "./auth";

export type ExpenseInput = {
  id?: string;
  groupId: string;
  store: string;
  date: string;
  category: string;
  items: { name: string; qty: number; price: number; category: string; taxable: boolean | null; users: string[]; mode: SplitMode; values: Record<string, number> }[];
  tax: number;
  tip: number;
  discount: number;
  total: number;
  payments: { user: string; cents: number }[];
  receiptPath?: string | null;
  allowDuplicate?: boolean;
};

const isCents = (c: unknown): c is number => Number.isSafeInteger(c) && Math.abs(c as number) <= 1e9;

/** Validates untrusted input and does the math. Returns the payload for save_expense(). */
export function buildExpense(input: ExpenseInput, allowed: Set<string>, actor: string) {
  const fail = (m: string): never => {
    throw new UserError(m);
  };
  const store = String(input.store ?? "").trim().slice(0, 80) || fail("Add the store name.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) fail("Pick a date.");
  if (!input.items?.length || input.items.length > 250) fail("Add at least one item.");
  const { tax, tip, discount, total } = input;
  if (![tax, tip, discount, total].every(isCents) || tax < 0 || tip < 0 || discount < 0) fail("Check the amounts.");
  if (total === 0) fail("The total can't be zero.");
  if (input.receiptPath && !(input.receiptPath.startsWith(`${input.groupId}/`) && !input.receiptPath.includes(".."))) fail("That receipt belongs to another group.");

  const items = input.items.map((i) => {
    const name = String(i.name ?? "").trim().slice(0, 80) || fail("Every item needs a name.");
    if (!isCents(i.price)) fail(`Check the price of ${name}.`);
    const users = [...new Set(i.users)];
    if (!users.length) fail(`Choose who ${name} is for.`);
    if (!users.every((u) => allowed.has(u))) fail("Someone on this bill isn't in the group.");
    let splits;
    try {
      splits = splitItem(i.price, users, i.mode, i.values);
    } catch (e) {
      return fail(`${name}: ${(e as Error).message}`);
    }
    const qty = Number.isFinite(i.qty) && i.qty > 0 ? i.qty : 1;
    return { name, qty, price: i.price, category: String(i.category || input.category).slice(0, 40), taxable: i.taxable ?? null, splits };
  });

  const prices = items.map((i) => i.price);
  if (Math.abs(totalGap({ items: prices, tax, tip, discount, total })) > TOLERANCE) fail("Items, tax, tip and discount don't add up to the total.");
  const payments = (input.payments ?? []).filter((p) => p.cents !== 0);
  if (!payments.every((p) => isCents(p.cents) && allowed.has(p.user))) fail("Check who paid.");
  if (new Set(payments.map((p) => p.user)).size !== payments.length) fail("Each person can only be listed once under who paid.");
  if (payments.reduce((a, p) => a + p.cents, 0) !== total) fail("The amounts paid must add up to the total.");

  return {
    id: input.id ?? "",
    group_id: input.groupId,
    actor,
    store,
    date: input.date,
    category: String(input.category || "Other").slice(0, 40),
    subtotal: prices.reduce((a, b) => a + b, 0),
    tax,
    tip,
    discount,
    total,
    receipt_path: input.receiptPath ?? null,
    items,
    payments,
    shares: billShares(items, total),
  };
}
