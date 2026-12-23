import Link from "next/link";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { myGroups } from "@/lib/data";

export default async function AddExpense({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const me = await requireUser();
  const groups = (await myGroups(me.id)).filter((g) => !g.archived);
  const { group } = await searchParams;
  const g = groups.find((x) => x.id === group) ?? (groups.length === 1 ? groups[0] : null);
  if (!groups.length)
    return (
      <Screen title="Add expense" back="/home" lead="Bills live in a group. Make one first.">
        <Link href="/groups" className="btn w-full">Create a group</Link>
      </Screen>
    );
  return (
    <Screen title="Add expense" back="/home" lead={g ? `Going into ${g.name}` : "Which group is it for?"}>
      {g ? (
        <div className="space-y-4">
          <Link href={`/expenses/new/scan?group=${g.id}`} className="block rounded-3xl bg-blue p-6 text-white">
            <span className="block font-display text-3xl font-extrabold tracking-tight">Scan receipt</span>
            <span className="mt-1 block">Take a photo and the items fill themselves in.</span>
          </Link>
          <Link href={`/expenses/new/review?group=${g.id}`} className="block rounded-3xl bg-raise p-6">
            <span className="block font-display text-2xl font-bold tracking-tight">Type it in</span>
            <span className="mt-1 block text-soft">For bills without a receipt.</span>
          </Link>
          {groups.length > 1 && <Link href="/expenses/new" className="link">Change group</Link>}
        </div>
      ) : (
        <div className="rows">{groups.map((x) => <Link key={x.id} href={`/expenses/new?group=${x.id}`} className="row font-display text-xl font-bold">{x.name}</Link>)}</div>
      )}
    </Screen>
  );
}
