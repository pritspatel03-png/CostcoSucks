import { notFound } from "next/navigation";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { myGroups } from "@/lib/data";
import { Scanner } from "./scanner";

export default async function Scan({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const me = await requireUser();
  const { group } = await searchParams;
  const g = (await myGroups(me.id)).find((x) => x.id === group && !x.archived);
  if (!g) notFound();
  return (
    <Screen title="Scan receipt" back={`/expenses/new?group=${g.id}`} lead="Lay it flat in good light. For a long one, add two photos that overlap.">
      <Scanner groupId={g.id} />
    </Screen>
  );
}
