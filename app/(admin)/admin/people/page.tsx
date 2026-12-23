import { DataTable, type TableRow } from "@/components/data-table";
import { Form } from "@/components/form";
import { Empty, Section, dateLabel } from "@/components/ui";
import { addUser, deleteUser, manageInvite, resetAccess, setActive } from "@/lib/actions/admin";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { isDeleted } from "@/lib/deleted";
import { overview } from "@/lib/overview";
import { admin, must } from "@/lib/supabase/server";

export default async function People() {
  const all = await everything();
  const sb = admin();
  const invites = must(await sb.from("invites").select("id, email, expires_at, groups(name)").is("accepted_at", null).order("created_at", { ascending: false }));
  const logins = must(await sb.auth.admin.listUsers({ perPage: 1000 })).users;
  const totals = all.currencies.map((c) => ({ c, o: overview(all.bills(c), all.paymentsIn(c), today().slice(0, 7)) }));
  const day = (d: string) => dateLabel(d.slice(0, 10));
  const people = all.people.filter((u) => !isDeleted(u.email));

  const rows: TableRow[] = people.map((u) => {
    const groups = all.groups.filter((g) => g.group_members.some((m) => m.user_id === u.id && m.status === "active"));
    const seen = logins.find((l) => l.id === u.id)?.last_sign_in_at;
    const mine = totals.filter((t) => t.o.share.get(u.id) || t.o.paidBy.get(u.id));
    const list = (f: (t: (typeof totals)[number]) => string) => (mine.length ? mine.map((t) => <div key={t.c}>{f(t)}</div>) : "-");
    const first = mine[0]?.o;
    const role = u.platform_role === "admin" ? "Admin" : "Member";
    const status = u.active ? "Active" : "Deactivated";
    return {
      id: u.id,
      search: `${u.name} ${u.email} ${groups.map((g) => g.name).join(" ")}`,
      tags: { role, status },
      sort: [u.name, status, u.created_at, first?.share.get(u.id) ?? 0, first?.paidBy.get(u.id) ?? 0, first?.net.get(u.id) ?? 0, ""],
      cells: [
        <div key="n" className="max-w-64 break-words"><div className="font-semibold">{u.name}</div><div className="text-soft">{u.email}</div>
          {groups.length > 0 && <div className="text-soft">In {groups.map((g) => g.name).join(", ")}</div>}</div>,
        <div key="s"><div>{status}</div><div className="text-soft">{role}</div></div>,
        <div key="j" className="whitespace-nowrap"><div>{day(u.created_at)}</div><div className="text-soft">{seen ? `seen ${day(seen)}` : "never signed in"}</div></div>,
        list(({ c, o }) => money(o.share.get(u.id) ?? 0, c)),
        list(({ c, o }) => money(o.paidBy.get(u.id) ?? 0, c)),
        list(({ c, o }) => {
          const net = o.net.get(u.id) ?? 0;
          return net ? `${net > 0 ? "is owed" : "owes"} ${money(Math.abs(net), c)}` : "square";
        }),
        u.id === all.me.id ? <span key="a" className="text-soft">You</span> : (
          <div key="a" className="flex flex-col items-start whitespace-nowrap">
            <Form action={setActive} confirmText={u.active ? `Deactivate ${u.name}? They can't sign in until you reactivate.` : undefined}>
              <input type="hidden" name="userId" value={u.id} /><input type="hidden" name="active" value={String(!u.active)} />
              <button className="link">{u.active ? "Deactivate" : "Reactivate"}</button></Form>
            {u.active && <Form action={resetAccess}><input type="hidden" name="email" value={u.email} /><button className="link">Reset access</button></Form>}
            <Form action={deleteUser} confirmText={`Delete ${u.name} (${u.email}) for good?${first?.net.get(u.id) ? " They still have an unsettled balance." : ""} This can't be undone.`}>
              <input type="hidden" name="userId" value={u.id} /><button className="link">Delete</button></Form>
          </div>
        ),
      ],
    };
  });

  const options = (values: string[]) => values.map((v) => ({ value: v, label: v }));
  return (
    <>
      <h1>People</h1>
      <DataTable noun="people" rows={rows} start={{ column: 2, down: false }}
        filters={[{ key: "status", label: "Status", options: options(["Active", "Deactivated"]) }, { key: "role", label: "Role", options: options(["Admin", "Member"]) }]}
        columns={[{ label: "Name" }, { label: "Status" }, { label: "Joined" },
          { label: "Share", right: true }, { label: "Paid", right: true }, { label: "Balance", right: true }, { label: "Actions", sort: false }]} />

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="Add someone">
          <Form action={addUser}>
            <label className="block"><span className="label">Name</span><input className="input" name="name" /></label>
            <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" required /></label>
            <button className="btn w-full">Send invite</button>
          </Form>
        </Section>

        <Section title="Waiting invites">
          <div className="rows">
            {invites.map((i) => (
              <Form key={i.id} action={manageInvite} className="space-y-1 py-3">
                <input type="hidden" name="inviteId" value={i.id} />
                <p className="truncate font-semibold">{i.email}</p>
                <p className="text-sm text-soft">{(i.groups as unknown as { name: string } | null)?.name ?? "No group"}, expires {day(i.expires_at)}</p>
                <div className="flex gap-5"><button className="link text-sm" name="do" value="resend">Resend</button><button className="link text-sm" name="do" value="revoke">Revoke</button></div>
              </Form>
            ))}
            {!invites.length && <Empty>None waiting.</Empty>}
          </div>
        </Section>
      </div>
    </>
  );
}
