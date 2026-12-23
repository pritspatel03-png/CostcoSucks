"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin, UserError } from "../auth";
import { SITE_URL } from "../config";
import { createInvite } from "../invites";
import { sendMail } from "../mail";
import { admin, must } from "../supabase/server";
import { field, run, type Result } from "./run";

export async function addUser(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireAdmin();
    const message = await createInvite(me, { email: field(f, "email"), name: field(f, "name"), role: "member", groupId: null });
    revalidatePath("/admin", "layout");
    return { ok: message };
  });
}

export async function manageInvite(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireAdmin();
    const sb = admin();
    const i = must(await sb.from("invites").select("*, groups(name)").eq("id", field(f, "inviteId")).single());
    let ok = "Invite revoked.";
    if (field(f, "do") === "resend") ok = await createInvite(me, { email: i.email, name: i.name, role: i.role, groupId: i.group_id, groupName: i.groups?.name });
    else must(await sb.from("invites").delete().eq("id", i.id));
    revalidatePath("/admin", "layout");
    return { ok };
  });
}

export async function setActive(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireAdmin();
    const userId = field(f, "userId");
    if (userId === me.id) throw new UserError("You can't deactivate yourself.");
    const active = field(f, "active") === "true";
    const sb = admin();
    must(await sb.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" }));
    must(await sb.from("profiles").update({ active }).eq("id", userId));
    revalidatePath("/admin", "layout");
  });
}

export async function resetAccess(_: Result, f: FormData) {
  return run(async () => {
    await requireAdmin();
    const email = field(f, "email");
    const data = must(await admin().auth.admin.generateLink({ type: "recovery", email }));
    const link = `${SITE_URL}/auth/confirm?type=recovery&token_hash=${data.properties!.hashed_token}`;
    const sent = await sendMail(email, "Reset your costosucks password", `Open this link:\n${link}`);
    return { ok: sent ? `Reset link sent to ${email}.` : `Email is not set up. Send this to ${email}: ${link}` };
  });
}

export async function saveSettings(_: Result, f: FormData) {
  return run(async () => {
    await requireAdmin();
    const categories = [...new Set(field(f, "categories").split(",").map((c) => c.trim().slice(0, 40)).filter(Boolean))];
    const currency = field(f, "currency").toUpperCase();
    if (!categories.length || !["CAD", "USD", "EUR", "GBP", "INR"].includes(currency)) throw new UserError("Check the currency and categories.");
    must(await admin().from("site_settings").update({ categories, currency, email_enabled: f.has("email_enabled") }).eq("id", true));
    revalidatePath("/admin", "layout");
    return { ok: "Saved. New groups use these." };
  });
}
