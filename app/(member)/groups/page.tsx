import Link from "next/link";
import { Form } from "@/components/form";
import { Empty, Screen, Section } from "@/components/ui";
import { createGroup } from "@/lib/actions/groups";
import { requireUser } from "@/lib/auth";
import { myGroups } from "@/lib/data";

export default async function Groups() {
  const me = await requireUser();
  const groups = await myGroups(me.id);
  return (
    <Screen title="Groups" back="/home">
      <div className="rows">
        {groups.map((g) => (
          <Link key={g.id} href={`/groups/${g.id}`} className="row">
            <span className="font-display text-xl font-bold">{g.name}</span>
            <span className="text-sm text-soft">{g.archived ? "Archived" : g.owner_id === me.id ? "Yours" : "Member"}</span>
          </Link>
        ))}
        {!groups.length && <Empty>You&apos;re not in a group yet.</Empty>}
      </div>
      <Section title="Create a group">
        <Form action={createGroup}>
          <label className="block"><span className="label">Group name</span><input className="input" name="name" maxLength={60} required /></label>
          <button className="btn w-full">Create group</button>
        </Form>
      </Section>
    </Screen>
  );
}
