import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { configured } from "./config";
import { admin, db } from "./supabase/server";

export type Profile = {
  id: string;
  name: string;
  email: string;
  platform_role: "admin" | "member";
  active: boolean;
  notify: Record<string, boolean>;
};
export type Role = "owner" | "admin" | "member";

/** An error whose message is safe to show the person. */
export class UserError extends Error {}

export const getProfile = cache(async (): Promise<Profile | null> => {
  if (!configured) return null;
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  return p?.active ? p : null;
});

export async function requireUser() {
  return (await getProfile()) ?? redirect("/login");
}

export async function requireAdmin() {
  const me = await requireUser();
  if (me.platform_role !== "admin") redirect("/home");
  return me;
}

/** For reading and changing bills: the platform admin may work in any group. */
export async function requireBillRole(groupId: string) {
  const me = await requireUser();
  return me.platform_role === "admin" ? { me, role: "admin" as Role } : requireRole(groupId);
}

/** Server-side role check for a group. Throws unless the user holds one of `roles`. */
export async function requireRole(groupId: string, roles: Role[] = ["owner", "admin", "member"]) {
  const me = await requireUser();
  const { data } = await admin()
    .from("group_members").select("role").eq("group_id", groupId).eq("user_id", me.id).eq("status", "active").maybeSingle();
  if (!data || !roles.includes(data.role)) throw new UserError("You don't have permission to do that in this group.");
  return { me, role: data.role as Role };
}
