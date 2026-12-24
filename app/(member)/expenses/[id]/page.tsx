import Link from "next/link";
import { receiptPhotos } from "@/lib/photos";
import { clock } from "@/lib/calendar";
import { notFound } from "next/navigation";
import { Form } from "@/components/form";
import { Avatar, Screen, Section, dateLabel } from "@/components/ui";
import { deleteExpense, unlockExpense } from "@/lib/actions/expenses";
import { requireUser } from "@/lib/auth";
import { money } from "@/lib/calculations";
import { EXPENSE_COLUMNS, members, names } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export default async function ExpenseDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const sb = await db();
  const { data: e } = await sb.from("expenses").select(`${EXPENSE_COLUMNS}, groups(name, currency), expense_items(*, item_splits(user_id, share_cents))`)
    .eq("id", id).is("deleted_at", null).order("position", { referencedTable: "expense_items" }).maybeSingle();
  if (!e) notFound();
  const people = await members(e.group_id);
  const who = names(people);
  const order = (id: string) => people.findIndex((p) => p.id === id);
  const role = people.find((m) => m.id === me.id)?.role;
  const involved = e.created_by === me.id || [...e.expense_shares, ...e.expense_payments].some((r: { user_id: string }) => r.user_id === me.id);
  const canEdit = involved || role !== "member";
  const m = (c: number) => money(c, e.groups.currency);
  const photos = await receiptPhotos(sb, e.receipt_path);
  const line = (label: string, cents: number, strong = false) => (
    <div className={`flex justify-between ${strong ? "figure pt-2 text-3xl" : "text-soft"}`}><span>{label}</span><span className="num">{m(cents)}</span></div>
  );

  return (
    <Screen title={e.store} back="/expenses" lead={`${dateLabel(e.expense_date)}${e.purchase_time ? ` at ${clock(e.purchase_time)}` : ""}, ${e.category}, ${e.groups.name}`}>
      <div className="receipt">
        <ul className="rows">
          {e.expense_items.map((i: { id: string; name: string; qty: number; price_cents: number; item_splits: { user_id: string; share_cents: number }[] }) => (
            <li key={i.id} className="py-3">
              <div className="flex justify-between gap-3 font-semibold"><span>{i.name}{Number(i.qty) !== 1 && <span className="text-soft"> x {Number(i.qty)}</span>}</span><span className="num">{m(i.price_cents)}</span></div>
              <p className="text-sm text-soft">{[...i.item_splits].sort((a, b) => order(a.user_id) - order(b.user_id)).map((s) => `${who(s.user_id)} ${m(s.share_cents)}`).join(", ")}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1 border-t-2 border-dashed border-line pt-3">
          {line("Subtotal", e.subtotal_cents)}
          {!!e.discount_cents && line("Discount", -e.discount_cents)}
          {!!e.tax_cents && line("Tax", e.tax_cents)}
          {!!e.tip_cents && line("Tip", e.tip_cents)}
          {line("Total", e.total_cents, true)}
        </div>
      </div>

      {([["Each share", e.expense_shares.map((s: { user_id: string; share_cents: number }) => [s.user_id, s.share_cents])],
         ["Paid by", e.expense_payments.map((p: { user_id: string; amount_cents: number }) => [p.user_id, p.amount_cents])]] as [string, [string, number][]][]).map(([title, rows]) => (
        <Section key={title} title={title}>
          <div className="rows">
            {rows.map(([u, c]) => <div key={u} className="row"><span className="flex items-center gap-3"><Avatar name={who(u)} />{who(u)}</span><span className="num font-bold">{m(c)}</span></div>)}
          </div>
        </Section>
      ))}

      {photos.length > 0 && (
        <Section title={photos.length > 1 ? "Receipt photos" : "Receipt photo"}>
          <div className="space-y-4">
            {photos.map((url, n) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="block">
                {/* A short-lived private link, so the image optimiser can't cache it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Receipt from ${e.store}${photos.length > 1 ? `, part ${n + 1}` : ""}`} className="max-h-96 w-full rounded-3xl bg-raise object-contain" />
                <span className="link">Open full size</span>
              </a>
            ))}
          </div>
        </Section>
      )}

      {e.settled_locked ? (
        <div className="space-y-3">
          <p>This bill is settled, so it&apos;s locked.</p>
          {role !== "member" && (
            <Form action={unlockExpense} confirmText="Unlock it? Any change shows up as a new amount to settle.">
              <input type="hidden" name="expenseId" value={e.id} /><button className="btn btn-line w-full">Unlock to adjust</button></Form>
          )}
        </div>
      ) : canEdit && (
        <div className="space-y-3">
          <Link href={`/expenses/${e.id}/edit`} className="btn w-full">Edit bill</Link>
          <Form action={deleteExpense} confirmText={`Delete ${e.store}? Balances will change.`}>
            <input type="hidden" name="expenseId" value={e.id} /><button className="btn w-full">Delete bill</button></Form>
        </div>
      )}
    </Screen>
  );
}
