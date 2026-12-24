"use server";
import { cookies } from "next/headers";
import { requireUser } from "../auth";
import { isPushEndpoint } from "../push-hosts";
import { admin, must } from "../supabase/server";

export async function savePush(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }): Promise<boolean> {
  const me = await requireUser();
  const { p256dh, auth } = sub.keys ?? {};
  if (!isPushEndpoint(sub.endpoint) || sub.endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) return false;
  // A device belongs to whoever turned it on last.
  const { error } = await admin().from("push_subscriptions").upsert({ endpoint: sub.endpoint, user_id: me.id, p256dh, auth });
  if (error) {
    console.error("push:", error.message);
    return false;
  }
  // Remembered so signing out on this device stops its notifications.
  (await cookies()).set("push", sub.endpoint, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 31536000, path: "/" });
  return true;
}

export async function removePush(endpoint: string): Promise<void> {
  const me = await requireUser();
  must(await admin().from("push_subscriptions").delete().eq("endpoint", String(endpoint)).eq("user_id", me.id));
  (await cookies()).delete("push");
}
