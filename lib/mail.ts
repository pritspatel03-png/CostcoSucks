import "server-only";
import nodemailer from "nodemailer";
import { after } from "next/server";
import { SITE_URL } from "./config";
import { sendPush } from "./push";
import { admin } from "./supabase/server";

// Any SMTP works. Gmail + an app password is free and reaches any address without owning a domain.
export async function sendMail(to: string, subject: string, body: string): Promise<boolean> {
  const { SMTP_USER, SMTP_PASS, SMTP_HOST = "smtp.gmail.com", SMTP_PORT = "465", MAIL_FROM } = process.env;
  if (!SMTP_USER || !SMTP_PASS) return false;
  try {
    const port = Number(SMTP_PORT);
    await nodemailer
      .createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
      .sendMail({ from: MAIL_FROM || `costosucks <${SMTP_USER}>`, to, subject, text: body });
    return true;
  } catch (e) {
    console.error("mail failed:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Emails and pushes after the response, respecting each person's toggles. The site switch is for email only. */
export function notify(userIds: string[], kind: "added" | "expense" | "edited" | "settled" | "weekly", subject: string, body: string, url = "/home") {
  after(async () => {
    if (!userIds.length) return;
    const sb = admin();
    const { data } = await sb.from("profiles").select("id, email, notify").in("id", userIds).eq("active", true);
    const wanted = (data ?? []).filter((p) => p.notify?.[kind] !== false);
    await sendPush(wanted.map((p) => p.id), { title: subject, body, url });
    const { data: s } = await sb.from("site_settings").select("email_enabled").single();
    if (!s?.email_enabled) return;
    for (const p of wanted) await sendMail(p.email, subject, `${body}\n\n${SITE_URL}${url}\nChange notification settings in Profile.`);
  });
}
