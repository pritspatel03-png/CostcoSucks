import Link from "next/link";
import { LinkSpinner } from "@/components/pending";
import { Empty, ExpenseRow, Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { money } from "@/lib/calculations";
import { myGroups, recentExpenses } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ group?: string; show?: string }> }) {
  const me = await requireUser();
  const { group, show } = await searchParams;
  const groups = await myGroups(me.id);
  const picked = groups.find((g) => g.id === group);
  const limit = Math.min(Number(show) || 30, 1000);
  const list = await recentExpenses((picked ? [picked] : groups).map((g) => g.id), limit);
  // One request signs every thumbnail; storage rules limit it to the person's own groups.
  const paths = list.flatMap((e) => (e.receipt_path ? [e.receipt_path] : []));
  const signed = paths.length ? (await (await db()).storage.from("receipts").createSignedUrls(paths, 600)).data : null;
  const photos = new Map(signed?.map((s) => [s.path, s.signedUrl]));
  const chip = (href: string, on: boolean, text: string) => (
    <Link key={href} href={href} aria-current={on || undefined} className={`btn btn-sm shrink-0 ${on ? "" : "btn-line"}`}><LinkSpinner>{text}</LinkSpinner></Link>
  );
  return (
    <Screen title="Bills" back="/home">
      <Link href={`/expenses/new${picked ? `?group=${picked.id}` : ""}`} className="btn w-full">Add expense</Link>
      <div>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2">
          {chip("/expenses", !picked, "All")}
          {groups.map((g) => chip(`/expenses?group=${g.id}`, picked?.id === g.id, g.name))}
        </div>
        <div className="rows">
          {list.map((e) => {
            const g = groups.find((x) => x.id === e.group_id)!;
            const mine = e.expense_shares.find((s) => s.user_id === me.id)?.share_cents;
            return <ExpenseRow key={e.id} id={e.id} store={e.store} date={e.expense_date} total={e.total_cents} currency={g.currency}
              note={mine ? `your share ${money(mine, g.currency)}` : g.name}
              photo={e.receipt_path ? photos.get(e.receipt_path) : null} />;
          })}
          {!list.length && <Empty>No bills here yet.</Empty>}
        </div>
        {list.length === limit && limit < 1000 && <Link className="link" href={`/expenses?${picked ? `group=${picked.id}&` : ""}show=${limit + 30}`}><LinkSpinner>Show more</LinkSpinner></Link>}
      </div>
    </Screen>
  );
}
