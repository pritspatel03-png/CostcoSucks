import { Form } from "@/components/form";
import { Avatar, Empty, Section, dateLabel } from "@/components/ui";
import { addUser, manageInvite, resetAccess, setActive } from "@/lib/actions/admin";
import { everything } from "@/lib/admin-data";
import { money } from "@/lib/calculations";
import { today } from "@/lib/config";
import { overview } from "@/lib/overview";
import { admin, must } from "@/lib/supabase/server";

export default async function People() {
  const all = await everything();
  const sb = admin();
  const invites = must(await sb.from("invites").select("id, email, expires_at, groups(name)").is("accepted_at", null).order("created_at", { ascending: false }));
  const logins = must(await sb.auth.admin.listUsers({ perPage: 1000 })).users;
  const totals = all.currencies.map((c) => ({ c, o: overview(all.bills(c), all.paymentsIn(c), today().slice(0, 7)) }));
  const day = (d: string) => dateLabel(d.slice(0, 10));

  return (
    <>
      <h1>People</h1>
      <div className="rows">
        {all.people.map((u) => {
          const groups = all.groups.filter((g) => g.group_members.some((m) => m.user_id === u.id && m.status === "active"));
          const seen = logins.find((l) => l.id === u.id)?.last_sign_in_at;
          return (
            <div key={u.id} className="person py-4">
              <div className="flex items-center gap-3"><Avatar name={u.name} on={u.active} />
                <span className="min-w-0"><span className="block font-semibold">{u.name}{u.platform_role === "admin" && " (admin)"}{!u.active && " (deactivated)"}</span>
                  <span className="block truncate text-sm text-soft">{u.email}</span></span></div>
              <div className="pl-[52px] text-sm">
                <p className="text-soft">Joined {day(u.created_at)}, {seen ? `last sign-in ${day(seen)}` : "never signed in"}</p>
                <p className="text-soft">{groups.length ? `In ${groups.map((g) => g.name).join(", ")}` : "Not in a group"}</p>
                {totals.filter((t) => t.o.share.get(u.id) || t.o.paidBy.get(u.id)).map(({ c, o }) => {
                  const net = o.net.get(u.id) ?? 0;
                  return <p key={c} className="num mt-1 font-semibold">Share {money(o.share.get(u.id) ?? 0, c)}, paid {money(o.paidBy.get(u.id) ?? 0, c)}, {net ? `${net > 0 ? "is owed" : "owes"} ${money(Math.abs(net), c)}` : "square"}</p>;
                })}
                {u.id !== all.me.id && (
                  <div className="flex flex-wrap gap-x-5">
                    <Form action={setActive} confirmText={u.active ? `Deactivate ${u.name}? They can't sign in until you reactivate.` : undefined}>
                      <input type="hidden" name="userId" value={u.id} /><input type="hidden" name="active" value={String(!u.active)} />
                      <button className="link">{u.active ? "Deactivate" : "Reactivate"}</button></Form>
                    {u.active && <Form action={resetAccess}><input type="hidden" name="email" value={u.email} /><button className="link">Reset access</button></Form>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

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
    </>
  );
}
