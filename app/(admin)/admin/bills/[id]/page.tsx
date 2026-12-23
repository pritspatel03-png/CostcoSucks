import { receiptPhotos } from "@/lib/photos";
import { notFound } from "next/navigation";
import { Editor } from "@/components/editor";
import { Form } from "@/components/form";
import { Back } from "@/components/ui";
import { unlockExpense } from "@/lib/actions/expenses";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { editorStart } from "@/lib/initial";
import { admin, must } from "@/lib/supabase/server";

export default async function AdminBill({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  const { saved } = await searchParams;
  const sb = admin();
  const { data: e } = await sb.from("expenses")
    .select("*, groups(name, currency, categories, archived), expense_items(*, item_splits(user_id, share_cents)), expense_payments(user_id, amount_cents)")
    .eq("id", id).is("deleted_at", null).order("position", { referencedTable: "expense_items" }).maybeSingle();
  if (!e) notFound();
  const rows = must(await sb.from("group_members").select("user_id, status, profiles(name)").eq("group_id", e.group_id).order("joined_at"));
  const { people, initial } = editorStart(e, rows.map((r) => ({ id: r.user_id, status: r.status, name: (r.profiles as unknown as { name: string }).name })));
  const photos = await receiptPhotos(sb, e.receipt_path);

  return (
    <>
      <div>
        <Back href="/admin/transactions">Transactions</Back>
        <h1 className="mt-4">{e.store}</h1>
        <p className="mt-3 text-lg text-soft">{e.groups.name}, {money(e.total_cents, e.groups.currency)}</p>
        {saved && <p role="status" className="mt-3 font-semibold text-link">Saved. Shares and balances are updated.</p>}
        {photos.map((url, n) => <a key={url} href={url} target="_blank" rel="noreferrer" className="link mr-5">View receipt photo{photos.length > 1 ? ` ${n + 1}` : ""}</a>)}
      </div>
      {e.groups.archived ? <p>This group is archived, so its bills can&apos;t change.</p> : e.settled_locked ? (
        <Form action={unlockExpense} confirmText="Unlock it? Any change shows up as a new amount to settle.">
          <p>This bill is settled, so it&apos;s locked.</p>
          <input type="hidden" name="expenseId" value={e.id} /><button className="btn w-full">Unlock to change</button>
        </Form>
      ) : (
        <Editor key={e.updated_at} groupId={e.group_id} currency={e.groups.currency} categories={e.groups.categories} people={people} me={me.id} today={today()} initial={initial} fromAdmin />
      )}
    </>
  );
}
