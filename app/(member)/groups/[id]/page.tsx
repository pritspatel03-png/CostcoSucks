import Link from "next/link";
import { notFound } from "next/navigation";
import { Form } from "@/components/form";
import { Avatar, Empty, Screen, Section, dateLabel } from "@/components/ui";
import { addRecurring, archiveGroup, deleteGroup, inviteMember, removeMember, revokeInvite, setRole, stopRecurring, updateGroup } from "@/lib/actions/groups";
import { requireUser } from "@/lib/auth";
import { money } from "@/lib/calculations";
import { groupNet, members, names } from "@/lib/data";
import { db, must } from "@/lib/supabase/server";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const sb = await db();
  const { data: g } = await sb.from("groups").select("*").eq("id", id).maybeSingle();
  if (!g) notFound();
  const all = await members(id);
  const active = all.filter((m) => m.status === "active");
  const role = active.find((m) => m.id === me.id)!.role;
  const manage = role !== "member";
  const net = await groupNet(id);
  const who = names(all);
  const invites = manage ? must(await sb.from("invites").select("id, email, role, expires_at").eq("group_id", id).is("accepted_at", null)) : [];
  const recurring = must(await sb.from("recurring_expenses").select("*").eq("group_id", id).order("day_of_month"));
  const activity = must(await sb.from("activity_log").select("*").eq("group_id", id).order("created_at", { ascending: false }).limit(10));
  const hidden = (userId?: string) => (<><input type="hidden" name="groupId" value={id} />{userId && <input type="hidden" name="userId" value={userId} />}</>);

  return (
    <Screen title={g.name} back="/groups" lead={g.archived ? "Archived. No new bills." : `${active.length} ${active.length === 1 ? "person" : "people"}, ${g.currency}`}>
      {!g.archived && <Link href={`/expenses/new?group=${id}`} className="btn w-full">Add expense</Link>}
      {manage && <a href="#invite" className="btn btn-line w-full">Invite people</a>}

      <Section title="People">
        <div className="rows">
          {active.map((m) => {
            const v = net.get(m.id) ?? 0;
            const canRemove = m.id !== me.id && m.role !== "owner" && (role === "owner" || (role === "admin" && m.role === "member"));
            return (
              <div key={m.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3"><Avatar name={m.name} /><span><span className="block font-semibold">{m.name}</span><span className="text-sm capitalize text-soft">{m.role}</span></span></span>
                  <span className="num text-sm font-semibold">{v ? `${v > 0 ? "gets" : "owes"} ${money(Math.abs(v), g.currency)}` : "square"}</span>
                </div>
                {(canRemove || (role === "owner" && m.id !== me.id)) && (
                  <details className="mt-1 pl-[52px]">
                    <summary className="link text-sm">Manage {m.name}</summary>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {role === "owner" && (
                        <Form action={setRole}>{hidden(m.id)}<input type="hidden" name="role" value={m.role === "admin" ? "member" : "admin"} />
                          <button className="btn btn-line btn-sm">{m.role === "admin" ? "Make member" : "Make admin"}</button></Form>
                      )}
                      {role === "owner" && (
                        <Form action={setRole} confirmText={`Make ${m.name} the owner of ${g.name}?`}>{hidden(m.id)}<input type="hidden" name="role" value="owner" />
                          <button className="btn btn-line btn-sm">Make owner</button></Form>
                      )}
                      {canRemove && <Form action={removeMember} confirmText={`Remove ${m.name}?`}>{hidden(m.id)}<button className="btn btn-line btn-sm">Remove</button></Form>}
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {manage && (
        <div id="invite" className="scroll-mt-4">
        <Section title="Invite by email">
          <Form action={inviteMember}>
            {hidden()}
            <label className="block"><span className="label">Name</span><input className="input" name="name" /></label>
            <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" required /></label>
            {role === "owner" && (
              <label className="block"><span className="label">Role</span>
                <select className="input" name="role"><option value="member">Member</option><option value="admin">Admin</option></select></label>
            )}
            <button className="btn w-full">Send invite</button>
          </Form>
          <div className="rows mt-3">
            {invites.map((i) => (
              <Form key={i.id} action={revokeInvite} className="row flex-wrap">
                {hidden()}<input type="hidden" name="inviteId" value={i.id} />
                <span className="min-w-0"><span className="block truncate">{i.email}</span><span className="text-sm text-soft">Waiting, expires {dateLabel(i.expires_at.slice(0, 10))}</span></span>
                <button className="link">Revoke</button>
              </Form>
            ))}
          </div>
        </Section>
        </div>
      )}

      <Section title="Monthly bills">
        <div className="rows">
          {recurring.map((r) => (
            <Form key={r.id} action={stopRecurring} className="row flex-wrap" confirmText={`Stop ${r.name}?`}>
              {hidden()}<input type="hidden" name="id" value={r.id} />
              <span><span className="block font-semibold">{r.name}, {money(r.amount_cents, g.currency)}</span>
                <span className="text-sm text-soft">Day {r.day_of_month}, paid by {who(r.split_json.payerId)}</span></span>
              <button className="link">Stop</button>
            </Form>
          ))}
          {!recurring.length && <Empty>Rent or internet can post by itself each month.</Empty>}
        </div>
        {!g.archived && (
          <details className="mt-2">
            <summary className="link">Add a monthly bill</summary>
            <Form action={addRecurring} className="mt-2 space-y-4">
              {hidden()}
              <label className="block"><span className="label">What is it?</span><input className="input" name="name" required /></label>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="label">Amount</span><input className="input num" name="amount" inputMode="decimal" required /></label>
                <label><span className="label">Day of month</span><input className="input" name="day" type="number" min={1} max={28} defaultValue={1} required /></label>
              </div>
              <label className="block"><span className="label">Paid by</span>
                <select className="input" name="payerId" defaultValue={me.id}>{active.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
              <fieldset><legend className="label">Shared equally by</legend>
                {active.map((m) => <label key={m.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="userIds" value={m.id} defaultChecked className="size-5 accent-blue" />{m.name}</label>)}
              </fieldset>
              <button className="btn w-full">Add monthly bill</button>
            </Form>
          </details>
        )}
      </Section>

      <Section title="Recent activity">
        <ul className="rows">
          {activity.map((a) => (
            <li key={a.id} className="py-3 text-sm">
              <span className="font-semibold">{!a.actor_id ? "Someone" : all.some((m) => m.id === a.actor_id) ? who(a.actor_id) : "The site admin"}</span> {a.action} {a.detail_json?.store ?? (a.entity === "group" ? "the group" : "a bill")}
              <span className="text-soft">, {dateLabel(a.created_at.slice(0, 10))}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Group settings">
        {manage && (
          <Form action={updateGroup}>
            {hidden()}
            <label className="block"><span className="label">Name</span><input className="input" name="name" defaultValue={g.name} required /></label>
            <label className="block"><span className="label">Categories, separated by commas</span><input className="input" name="categories" defaultValue={g.categories.join(", ")} required /></label>
            <label className="block"><span className="label">Currency (locked once there are bills)</span>
              <select className="input" name="currency" defaultValue={g.currency}>{["CAD", "USD", "EUR", "GBP", "INR"].map((c) => <option key={c}>{c}</option>)}</select></label>
            <button className="btn btn-line w-full">Save settings</button>
          </Form>
        )}
        {role === "owner" ? (
          <div className="mt-4 space-y-4">
            <Form action={archiveGroup}>{hidden()}<input type="hidden" name="archived" value={String(!g.archived)} />
              <button className="link">{g.archived ? "Restore group" : "Archive group"}</button></Form>
            <details>
              <summary className="link">Delete group</summary>
              <Form action={deleteGroup} className="mt-2 space-y-3">
                {hidden()}
                <p className="text-sm text-soft">This erases every bill and payment in {g.name}. It can&apos;t be undone.</p>
                <label className="block"><span className="label">Type {g.name} to confirm</span><input className="input" name="confirm" autoComplete="off" required /></label>
                <button className="btn w-full">Delete for good</button>
              </Form>
            </details>
          </div>
        ) : (
          <Form action={removeMember} confirmText={`Leave ${g.name}?`} className="mt-4 space-y-3">{hidden(me.id)}<button className="link">Leave group</button></Form>
        )}
      </Section>
    </Screen>
  );
}
