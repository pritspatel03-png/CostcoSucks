import { notFound, redirect } from "next/navigation";
import { Editor } from "@/components/editor";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/config";
import { members } from "@/lib/data";
import { editorStart } from "@/lib/initial";
import { db } from "@/lib/supabase/server";

export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const { data: e } = await (await db()).from("expenses")
    .select("*, groups(currency, categories), expense_items(*, item_splits(user_id, share_cents)), expense_payments(user_id, amount_cents)")
    .eq("id", id).is("deleted_at", null).order("position", { referencedTable: "expense_items" }).maybeSingle();
  if (!e) notFound();
  if (e.settled_locked) redirect(`/expenses/${id}`);
  const { people, initial } = editorStart(e, await members(e.group_id));

  return (
    <Screen title="Edit bill" back={`/expenses/${id}`} lead="Shares are worked out again when you save.">
      <Editor groupId={e.group_id} currency={e.groups.currency} categories={e.groups.categories} people={people} me={me.id} today={today()} initial={initial} />
    </Screen>
  );
}
