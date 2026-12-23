import { notFound } from "next/navigation";
import { Editor } from "@/components/editor";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/config";
import { members, myGroups } from "@/lib/data";

export default async function Review({ searchParams }: { searchParams: Promise<{ group?: string; scan?: string }> }) {
  const me = await requireUser();
  const { group, scan } = await searchParams;
  const g = (await myGroups(me.id)).find((x) => x.id === group && !x.archived);
  if (!g) notFound();
  const people = (await members(g.id)).filter((m) => m.status === "active");
  return (
    <Screen title="Who had what?" back={`/expenses/new?group=${g.id}`} lead="Tap the faces on each item.">
      <Editor groupId={g.id} currency={g.currency} categories={g.categories} people={people} me={me.id} today={today()} scanned={scan === "1"} />
    </Screen>
  );
}
