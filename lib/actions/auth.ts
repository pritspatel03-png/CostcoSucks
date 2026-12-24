"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getProfile, UserError } from "../auth";
import { SITE_URL } from "../config";
import { hashToken } from "../invites";
import { notify, sendMail } from "../mail";
import { admin, db, must } from "../supabase/server";
import { field, run, type Result } from "./run";

// Only same-site paths, so ?next= can't send people elsewhere.
const safeNext = (n: string) => (/^\/(?![/\\])/.test(n) ? n : "/");

export async function signIn(_: Result, f: FormData) {
  return run(async () => {
    const supabase = await db();
    const { error } = await supabase.auth.signInWithPassword({ email: field(f, "email"), password: String(f.get("password")) });
    if (error) throw new UserError("Email or password is wrong.");
    redirect(safeNext(field(f, "next")));
  });
}

export async function emailLink(_: Result, f: FormData) {
  return run(async () => {
    const email = field(f, "email").toLowerCase();
    const type = field(f, "type") === "recovery" ? "recovery" : "magiclink";
    if (!email) throw new UserError("Type your email first.");
    const sb = admin();
    const { data: p } = await sb.from("profiles").select("id").eq("email", email).eq("active", true).maybeSingle();
    if (p) await sendSignInLink(email, type);
    // Same answer either way, so this can't be used to find out who has an account.
    return { ok: "If that email has an account, a link is on its way." };
  });
}

async function sendSignInLink(email: string, type: "magiclink" | "recovery") {
  const data = must(await admin().auth.admin.generateLink({ type, email }));
  const link = `${SITE_URL}/auth/confirm?type=${type}&token_hash=${data.properties!.hashed_token}`;
  return sendMail(email, type === "recovery" ? "Reset your costosucks password" : "Your costosucks sign-in link", `Open this link:\n${link}\n\nIt works once and expires in an hour.`);
}

export async function confirmLink(_: Result, f: FormData) {
  return run(async () => {
    const type = field(f, "type") === "recovery" ? "recovery" : "magiclink";
    const { error } = await (await db()).auth.verifyOtp({ type, token_hash: field(f, "token_hash") });
    if (error) throw new UserError("That link has expired. Ask for a new one.");
    redirect(type === "recovery" ? "/profile?reset=1" : "/");
  });
}

export async function signOut() {
  const client = await db();
  // This device stops getting this person's notifications.
  const jar = await cookies();
  const endpoint = jar.get("push")?.value;
  const { data } = await client.auth.getUser();
  if (endpoint && data.user) await admin().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", data.user.id);
  jar.delete("push");
  await client.auth.signOut();
  redirect("/login");
}

export async function findInvite(token: string) {
  const { data } = await admin().from("invites").select("*, groups(name)").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data || data.accepted_at || Date.parse(data.expires_at) < Date.now()) return null;
  return data as typeof data & { groups: { name: string } | null };
}

async function join(invite: NonNullable<Awaited<ReturnType<typeof findInvite>>>, userId: string, name: string) {
  const sb = admin();
  // Claim the invite first so it can only be used once.
  const claimed = must(await sb.from("invites").update({ accepted_at: new Date().toISOString() }).eq("id", invite.id).is("accepted_at", null).select("id"));
  if (!claimed.length) throw new UserError("This invite was already used.");
  if (!invite.group_id) return;
  const { data: m } = await sb.from("group_members").select("status").eq("group_id", invite.group_id).eq("user_id", userId).maybeSingle();
  if (m?.status !== "active") {
    must(await sb.from("group_members").upsert({ group_id: invite.group_id, user_id: userId, role: invite.role, status: "active" }));
    must(await sb.from("activity_log").insert({ group_id: invite.group_id, actor_id: userId, action: "joined", entity: "group" }));
    notify([userId, invite.invited_by], "added", `${name} joined ${invite.groups?.name}`, `${name} is now in ${invite.groups?.name}.`);
  }
}

export async function acceptInvite(_: Result, f: FormData) {
  return run(async () => {
    const invite = await findInvite(field(f, "token"));
    if (!invite) throw new UserError("This invite has expired. Ask your group admin to resend it.");
    const me = await getProfile();
    if (me) {
      if (me.email !== invite.email) throw new UserError(`This invite is for ${invite.email}. Sign out first.`);
      await join(invite, me.id, me.name);
    } else {
      const name = field(f, "name").slice(0, 60);
      const password = String(f.get("password"));
      if (!name) throw new UserError("Tell us your name.");
      if (password.length < 8) throw new UserError("Use at least 8 characters for the password.");
      const { data, error } = await admin().auth.admin.createUser({ email: invite.email, password, email_confirm: true, user_metadata: { name } });
      if (error) throw new UserError("That email already has an account. Sign in, then open the invite again.");
      await join(invite, data.user.id, name);
      must(await (await db()).auth.signInWithPassword({ email: invite.email, password }));
    }
    redirect(invite.group_id ? `/groups/${invite.group_id}` : "/install");
  });
}
