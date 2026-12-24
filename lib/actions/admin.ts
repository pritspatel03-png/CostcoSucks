"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin, UserError } from "../auth";
import { SITE_URL } from "../config";
import { DELETED_DOMAIN } from "../deleted";
import { createInvite } from "../invites";
import { sendMail } from "../mail";
import { admin, must } from "../supabase/server";
import { field, run, type Result } from "./run";

const z = (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new UserError("Bad request.");
  return id;
};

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

export async function deleteUser(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireAdmin();
    const userId = z(field(f, "userId"));
    if (userId === me.id) throw new UserError("You can't delete yourself.");
    const sb = admin();
    const owned = must(await sb.from("groups").select("name").eq("owner_id", userId));
    if (owned.length) throw new UserError(`They own ${owned.map((g) => g.name).join(", ")}. Delete ${owned.length > 1 ? "those groups" : "that group"} first.`);

    // Deleting the row would cascade into bill shares, so check for history before choosing.
    const uses = await Promise.all([
      sb.from("expense_shares").select("*", { count: "exact", head: true }).eq("user_id", userId),
      sb.from("expense_payments").select("*", { count: "exact", head: true }).eq("user_id", userId),
      sb.from("item_splits").select("*", { count: "exact", head: true }).eq("user_id", userId),
      sb.from("expenses").select("*", { count: "exact", head: true }).eq("created_by", userId),
      sb.from("settlements").select("*", { count: "exact", head: true }).or(`from_user.eq.${z(userId)},to_user.eq.${z(userId)}`),
    ]);
    if (uses.some((u) => u.error)) throw new Error("could not check history");
    const email = must(await sb.from("profiles").select("email").eq("id", userId).single()).email;
    must(await sb.from("invites").delete().or(`invited_by.eq.${z(userId)},email.eq."${email.replace(/["\\]/g, "")}"`));

    if (!uses.some((u) => u.count)) {
      must(await sb.auth.admin.deleteUser(userId));
      revalidatePath("/admin", "layout");
      return { ok: "Deleted." };
    }
    const gone = `deleted-${userId}${DELETED_DOMAIN}`;
    must(await sb.auth.admin.updateUserById(userId, {
      email: gone, email_confirm: true, password: randomBytes(24).toString("base64url"), ban_duration: "876000h", user_metadata: { name: "Deleted user" },
    }));
    must(await sb.from("profiles").update({ name: "Deleted user", email: gone, active: false, platform_role: "member" }).eq("id", userId));
    must(await sb.from("group_members").update({ status: "removed", role: "member" }).eq("user_id", userId));
    await sb.from("push_subscriptions").delete().eq("user_id", userId);
    revalidatePath("/admin", "layout");
    return { ok: "Deleted. Past bills keep their amounts." };
  });
}

export async function deleteAnyGroup(_: Result, f: FormData) {
  return run(async () => {
    await requireAdmin();
    const groupId = z(field(f, "groupId"));
    const sb = admin();
    const g = must(await sb.from("groups").select("name").eq("id", groupId).single());
    if (field(f, "confirm") !== g.name) throw new UserError(`Type ${g.name} exactly to delete it.`);
    const bucket = sb.storage.from("receipts");
    for (;;) {
      const files = must(await bucket.list(groupId, { limit: 100 }));
      if (!files.length) break;
      must(await bucket.remove(files.map((x) => `${groupId}/${x.name}`)));
    }
    must(await sb.from("groups").delete().eq("id", groupId));
    revalidatePath("/", "layout");
    return { ok: "Deleted." };
  });
}
