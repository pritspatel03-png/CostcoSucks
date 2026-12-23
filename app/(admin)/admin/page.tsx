import Link from "next/link";
import { Form } from "@/components/form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, Empty, Screen, Section, dateLabel } from "@/components/ui";
import { addUser, manageInvite, resetAccess, saveSettings, setActive } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { today } from "@/lib/config";
import { myGroups } from "@/lib/data";
import { admin, must } from "@/lib/supabase/server";

export default async function Admin() {
  const me = await requireAdmin();
  const sb = admin();
  const month = `${today().slice(0, 7)}-01`;
  const [users, groups, invites, settings, spent, scans, mine] = await Promise.all([
    sb.from("profiles").select("id, name, email, active, platform_role").order("created_at").then(must),
    sb.from("groups").select("id, name, archived, profiles!groups_owner_id_fkey(name), group_members(status)").order("created_at").then(must),
    sb.from("invites").select("id, email, expires_at, groups(name)").is("accepted_at", null).order("created_at", { ascending: false }).then(must),
    sb.from("site_settings").select("*").single().then(must),
    sb.from("expenses").select("id", { count: "exact", head: true }).gte("expense_date", month).is("deleted_at", null),
    sb.from("scan_log").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 864e5).toISOString()),
    myGroups(me.id),
  ]);
  // Activity only for groups the admin belongs to; nobody's personal stats are loaded here.
  const activity = mine.length
    ? must(await sb.from("activity_log").select("*, profiles(name), groups(name)").in("group_id", mine.map((g) => g.id)).order("created_at", { ascending: false }).limit(15))
    : [];

  return (
    <Screen title="Admin" lead="Only you can open this." aside={<ThemeToggle />}>
      <Link href="/home" className="btn w-full">Go to my home</Link>
      <dl className="grid grid-cols-2 gap-3">
        {([["People", users.length], ["Groups", groups.length], ["Bills this month", spent.count ?? 0], ["Waiting invites", invites.length]] as const).map(([k, v]) => (
          <div key={k} className="rounded-3xl bg-raise p-4"><dt className="text-sm text-soft">{k}</dt><dd className="figure text-5xl">{v}</dd></div>
        ))}
      </dl>
      <p className="!mt-4 text-sm text-soft">{scans.count ?? 0} receipt scans in the last 24 hours. Google AI Studio shows your free limit.</p>

      <Section title="Add someone">
        <Form action={addUser}>
          <label className="block"><span className="label">Name</span><input className="input" name="name" /></label>
          <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" required /></label>
          <button className="btn w-full">Send invite</button>
        </Form>
      </Section>

      <Section title="People">
        <div className="rows">
          {users.map((u) => (
            <div key={u.id} className="py-3">
              <div className="flex items-center gap-3"><Avatar name={u.name} on={u.active} />
                <span className="min-w-0"><span className="block font-semibold">{u.name}{!u.active && " (deactivated)"}</span><span className="block truncate text-sm text-soft">{u.email}</span></span></div>
              {u.id !== me.id && (
                <div className="flex flex-wrap gap-x-5 pl-[52px]">
                  <Form action={setActive} confirmText={u.active ? `Deactivate ${u.name}? They can't sign in until you reactivate.` : undefined}>
                    <input type="hidden" name="userId" value={u.id} /><input type="hidden" name="active" value={String(!u.active)} />
                    <button className="link text-sm">{u.active ? "Deactivate" : "Reactivate"}</button></Form>
                  {u.active && <Form action={resetAccess}><input type="hidden" name="email" value={u.email} /><button className="link text-sm">Reset access</button></Form>}
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Waiting invites">
        <div className="rows">
          {invites.map((i) => (
            <Form key={i.id} action={manageInvite} className="space-y-1 py-3">
              <input type="hidden" name="inviteId" value={i.id} />
              <p className="truncate font-semibold">{i.email}</p>
              <p className="text-sm text-soft">{(i.groups as unknown as { name: string } | null)?.name ?? "No group"}, expires {dateLabel(i.expires_at.slice(0, 10))}</p>
              <div className="flex gap-5"><button className="link text-sm" name="do" value="resend">Resend</button><button className="link text-sm" name="do" value="revoke">Revoke</button></div>
            </Form>
          ))}
          {!invites.length && <Empty>None waiting.</Empty>}
        </div>
      </Section>

      <Section title="All groups">
        <div className="rows">
          {groups.map((g) => (
            <div key={g.id} className="row">
              <span><span className="block font-semibold">{g.name}{g.archived && " (archived)"}</span><span className="text-sm text-soft">Owner: {(g.profiles as unknown as { name: string }).name}</span></span>
              {mine.some((x) => x.id === g.id) ? <Link href={`/groups/${g.id}`} className="link">Manage</Link>
                : <span className="text-sm text-soft">{g.group_members.filter((m) => m.status === "active").length} people</span>}
            </div>
          ))}
          {!groups.length && <Empty>No groups yet.</Empty>}
        </div>
      </Section>

      <Section title="Activity in your groups">
        <ul className="rows">
          {activity.map((a) => (
            <li key={a.id} className="py-3 text-sm"><span className="font-semibold">{a.profiles?.name ?? "Someone"}</span> {a.action} {a.detail_json?.store ?? (a.entity === "group" ? "the group" : "a bill")}
              <span className="text-soft">, {a.groups?.name}, {dateLabel(a.created_at.slice(0, 10))}</span></li>
          ))}
          {!activity.length && <Empty>Nothing yet.</Empty>}
        </ul>
      </Section>

      <Section title="Site settings">
        <Form action={saveSettings}>
          <label className="block"><span className="label">Default currency</span>
            <select className="input" name="currency" defaultValue={settings.currency}>{["CAD", "USD", "EUR", "GBP", "INR"].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block"><span className="label">Default categories, separated by commas</span><input className="input" name="categories" defaultValue={settings.categories.join(", ")} required /></label>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="email_enabled" defaultChecked={settings.email_enabled} className="size-5 accent-blue" />Send notification emails</label>
          <button className="btn btn-line w-full">Save settings</button>
        </Form>
      </Section>
      <a href="/api/export?scope=groups" className="btn btn-line w-full">Export my groups (CSV)</a>
    </Screen>
  );
}
