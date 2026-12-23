import "server-only";
import nodemailer from "nodemailer";
import { after } from "next/server";
import { SITE_URL } from "./config";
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

/** Sends after the response, respecting each person's toggle and the site switch. */
export function notify(userIds: string[], kind: "added" | "expense" | "edited" | "settled" | "weekly", subject: string, body: string) {
  after(async () => {
    const sb = admin();
    const { data: s } = await sb.from("site_settings").select("email_enabled").single();
    if (!s?.email_enabled || !userIds.length) return;
    const { data } = await sb.from("profiles").select("email, notify").in("id", userIds).eq("active", true);
    for (const p of data ?? []) {
      if (p.notify?.[kind] !== false) await sendMail(p.email, subject, `${body}\n\n${SITE_URL}\nChange email settings in Profile.`);
    }
  });
}
