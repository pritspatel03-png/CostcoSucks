import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { UserError, type Profile } from "./auth";
import { SITE_URL } from "./config";
import { sendMail } from "./mail";
import { admin, must } from "./supabase/server";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Creates (or replaces) an invite and emails it. Only the hash is stored. */
export async function createInvite(by: Profile, opts: { email: string; name: string; role: "admin" | "member"; groupId: string | null; groupName?: string }) {
  const email = opts.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError("That email address doesn't look right.");
  const token = randomBytes(32).toString("base64url");
  const sb = admin();
  const old = sb.from("invites").delete().eq("email", email).is("accepted_at", null);
  must(await (opts.groupId ? old.eq("group_id", opts.groupId) : old.is("group_id", null)));
  must(await sb.from("invites").insert({
    group_id: opts.groupId, email, name: opts.name.slice(0, 60), role: opts.role, token_hash: hashToken(token),
    invited_by: by.id, expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
  }));
  const link = `${SITE_URL}/accept-invite?token=${token}`;
  const sent = await sendMail(email, `${by.name} invited you to costosucks`,
    `${by.name} invited you to ${opts.groupName ?? "costosucks"}.\n\nAccept here (works for 7 days):\n${link}`);
  if (sent) return `Invite sent to ${email}.`;
  // Whoever holds the link can set that person's password, so only the platform admin ever sees it.
  if (by.platform_role === "admin") return `Email is not set up, so send this link to ${email} yourself: ${link}`;
  return `Invite saved, but the email could not be sent. Ask the site admin to resend it.`;
}
