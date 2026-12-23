import "server-only";
import { unstable_rethrow } from "next/navigation";
import { UserError } from "../auth";

export type Result = { error?: string; ok?: string; duplicate?: boolean };

/** Turns thrown errors into a message for the form. Redirects pass through. */
export async function run(fn: () => Promise<Result | void>): Promise<Result> {
  try {
    return (await fn()) ?? {};
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof UserError) return { error: e.message };
    console.error(e);
    return { error: "Something went wrong. Nothing was saved; try again." };
  }
}

export const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
