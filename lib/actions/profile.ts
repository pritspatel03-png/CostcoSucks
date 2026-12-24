"use server";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireUser, UserError } from "../auth";
import { SUPABASE_ANON, SUPABASE_URL } from "../config";
import { sendMail } from "../mail";
import { admin, db, must } from "../supabase/server";
import { field, run, type Result } from "./run";

export async function saveProfile(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireUser();
    const name = field(f, "name").slice(0, 60);
    if (!name) throw new UserError("Your name can't be empty.");
    const notify = Object.fromEntries(["added", "expense", "edited", "settled", "weekly"].map((k) => [k, f.has(k)]));
    must(await admin().from("profiles").update({ name, notify }).eq("id", me.id));
    revalidatePath("/", "layout");
    return { ok: "Saved." };
  });
}

export async function setPassword(_: Result, f: FormData) {
  return run(async () => {
    await requireUser();
    const password = String(f.get("password"));
    if (password.length < 8) throw new UserError("Use at least 8 characters.");
    const { error } = await (await db()).auth.updateUser({ password });
    if (error) throw new UserError(error.message);
    return { ok: "Password updated." };
  });
}

/** Changes the address a person signs in with. Their password proves it is really them. */
export async function changeEmail(_: Result, f: FormData) {
  return run(async () => {
    const me = await requireUser();
    const email = field(f, "email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith("@deleted.invalid")) throw new UserError("That email address doesn't look right.");
    if (email !== field(f, "again").toLowerCase()) throw new UserError("The two email addresses don't match.");
    if (email === me.email) throw new UserError("That's already your email.");
    // A throwaway client, so checking the password leaves this session alone.
    const check = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: wrong } = await check.auth.signInWithPassword({ email: me.email, password: String(f.get("password")) });
    if (wrong) throw new UserError("That password is wrong.");
    const sb = admin();
    if (must(await sb.from("profiles").select("id").eq("email", email)).length) throw new UserError("Another account already uses that email.");
    const { error } = await sb.auth.admin.updateUserById(me.id, { email, email_confirm: true });
    if (error) throw new UserError("Couldn't change the email. Try another address.");
    must(await sb.from("profiles").update({ email }).eq("id", me.id));
    await sendMail(me.email, "Your costosucks email changed", `You now sign in with ${email}. If you didn't do this, tell the site admin.`);
    revalidatePath("/", "layout");
    return { ok: `Done. Sign in with ${email} from now on.` };
  });
}
