"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, requireUser, UserError } from "../auth";
import { parseMoney } from "../calculations";
import { groupNet } from "../data";
import { createInvite } from "../invites";
import { admin, must } from "../supabase/server";
import { field, run, type Result } from "./run";

const currencies = ["CAD", "USD", "EUR", "GBP", "INR"];

const log = async (group_id: string, actor_id: string, action: string, entity: string, detail_json = {}) =>
  must(await admin().from("activity_log").insert({ group_id, actor_id, action, entity, detail_json }));

export async function createGroup(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireUser();
    const name = field(f, "name").slice(0, 60);
    if (!name) throw new UserError("Give the group a name.");
    const sb = admin();
    const s = must(await sb.from("site_settings").select("*").single());
    const g = must(await sb.from("groups").insert({ name, owner_id: me.id, currency: s.currency, categories: s.categories }).select("id").single());
    must(await sb.from("group_members").insert({ group_id: g.id, user_id: me.id, role: "owner" }));
    await log(g.id, me.id, "created", "group", { name });
    redirect(`/groups/${g.id}`);
  });
}

export async function inviteMember(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    const { me, role } = await requireRole(groupId, ["owner", "admin"]);
    const invited = field(f, "role") === "admin" && role === "owner" ? "admin" : "member";
    const g = must(await admin().from("groups").select("name").eq("id", groupId).single());
    const message = await createInvite(me, { email: field(f, "email"), name: field(f, "name"), role: invited, groupId, groupName: g.name });
    revalidatePath(`/groups/${groupId}`);
    return { ok: message };
  });
}

export async function revokeInvite(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    await requireRole(groupId, ["owner", "admin"]);
    must(await admin().from("invites").delete().eq("id", field(f, "inviteId")).eq("group_id", groupId));
    revalidatePath(`/groups/${groupId}`);
  });
}

/** Remove someone, or leave (when userId is you). Blocked while money is still owed. */
export async function removeMember(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    const userId = field(f, "userId");
    const { me, role } = await requireRole(groupId);
    const leaving = userId === me.id;
    const sb = admin();
    const target = must(await sb.from("group_members").select("role").eq("group_id", groupId).eq("user_id", userId).single());
    if (target.role === "owner") throw new UserError("The owner has to transfer the group first.");
    if (!leaving && !(role === "owner" || (role === "admin" && target.role === "member"))) throw new UserError("You can't remove that person.");
    if ((await groupNet(groupId)).get(userId)) throw new UserError("Settle their balance first, then try again.");
    must(await sb.from("group_members").update({ status: "removed" }).eq("group_id", groupId).eq("user_id", userId));
    await log(groupId, me.id, leaving ? "left" : "removed a member from", "group");
    if (leaving) redirect("/groups");
    revalidatePath(`/groups/${groupId}`);
  });
}

export async function setRole(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    const userId = field(f, "userId");
    const { me } = await requireRole(groupId, ["owner"]);
    if (userId === me.id) throw new UserError("You're the owner.");
    const role = field(f, "role");
    const sb = admin();
    const set = (u: string, r: string) => sb.from("group_members").update({ role: r }).eq("group_id", groupId).eq("user_id", u).eq("status", "active");
    if (role === "owner") {
      if (!must(await set(userId, "owner").select("user_id")).length) throw new UserError("They're no longer in this group.");
      must(await set(me.id, "admin"));
      must(await sb.from("groups").update({ owner_id: userId }).eq("id", groupId));
    } else must(await set(userId, role === "admin" ? "admin" : "member"));
    await log(groupId, me.id, "changed a role in", "group");
    revalidatePath(`/groups/${groupId}`);
  });
}

export async function updateGroup(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    await requireRole(groupId, ["owner", "admin"]);
    const name = field(f, "name").slice(0, 60);
    const categories = [...new Set(field(f, "categories").split(",").map((c) => c.trim().slice(0, 40)).filter(Boolean))];
    if (!name || !categories.length) throw new UserError("A group needs a name and at least one category.");
    const currency = currencies.find((c) => c === field(f, "currency"));
    const sb = admin();
    const { count } = await sb.from("expenses").select("id", { count: "exact", head: true }).eq("group_id", groupId);
    // Currency is fixed once there are bills: changing it would silently relabel old amounts.
    must(await sb.from("groups").update({ name, categories, ...(currency && !count ? { currency } : {}) }).eq("id", groupId));
    revalidatePath(`/groups/${groupId}`);
    return { ok: "Saved." };
  });
}

export async function archiveGroup(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    const { me } = await requireRole(groupId, ["owner"]);
    const archived = field(f, "archived") === "true";
    must(await admin().from("groups").update({ archived }).eq("id", groupId));
    await log(groupId, me.id, archived ? "archived" : "restored", "group");
    revalidatePath(`/groups/${groupId}`);
  });
}

export async function deleteGroup(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    await requireRole(groupId, ["owner"]);
    const sb = admin();
    const g = must(await sb.from("groups").select("name").eq("id", groupId).single());
    if (field(f, "confirm") !== g.name) throw new UserError(`Type ${g.name} exactly to delete it.`);
    must(await sb.from("groups").delete().eq("id", groupId));
    redirect("/groups");
  });
}

export async function addRecurring(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    await requireRole(groupId);
    const name = field(f, "name").slice(0, 80);
    const amount = parseMoney(field(f, "amount"));
    const day = Number(field(f, "day"));
    const userIds = f.getAll("userIds").map(String);
    const payerId = field(f, "payerId");
    const sb = admin();
    const active = must(await sb.from("group_members").select("user_id").eq("group_id", groupId).eq("status", "active")).map((m) => m.user_id);
    if (!name || !amount || amount <= 0) throw new UserError("Add a name and an amount.");
    if (!Number.isInteger(day) || day < 1 || day > 28) throw new UserError("Pick a day from 1 to 28.");
    if (!userIds.length || ![...userIds, payerId].every((u) => active.includes(u))) throw new UserError("Choose who shares it and who pays.");
    must(await sb.from("recurring_expenses").insert({ group_id: groupId, name, amount_cents: amount, day_of_month: day, split_json: { userIds, payerId } }));
    revalidatePath(`/groups/${groupId}`);
    return { ok: "Added. It posts on that day each month." };
  });
}

export async function stopRecurring(_: Result, f: FormData) {
  return run(async () => {
    const groupId = field(f, "groupId");
    await requireRole(groupId);
    must(await admin().from("recurring_expenses").delete().eq("id", field(f, "id")).eq("group_id", groupId));
    revalidatePath(`/groups/${groupId}`);
  });
}
