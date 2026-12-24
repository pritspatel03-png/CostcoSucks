"use server";
import { revalidatePath } from "next/cache";
import { requireUser, UserError } from "../auth";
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
