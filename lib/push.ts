import "server-only";
import webpush from "web-push";
import { SITE_URL } from "./config";
import { admin } from "./supabase/server";

export const pushKey = () => (process.env.VAPID_PRIVATE_KEY ? (process.env.VAPID_PUBLIC_KEY ?? "") : "");

export async function sendPush(userIds: string[], message: { title: string; body: string; url: string }) {
  if (!pushKey() || !userIds.length) return;
  const sb = admin();
  const { data, error } = await sb.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", userIds);
  if (error) return console.error("push:", error.message);
  const vapidDetails = { subject: SITE_URL.startsWith("https:") ? SITE_URL : "https://localhost", publicKey: pushKey(), privateKey: process.env.VAPID_PRIVATE_KEY! };
  await Promise.all(data.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), { vapidDetails, TTL: 86400, timeout: 5000 });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // 404/410: the person removed the app or turned notifications off in the phone.
      if (status === 404 || status === 410) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push failed:", status ?? (e as Error).message);
    }
  }));
}
