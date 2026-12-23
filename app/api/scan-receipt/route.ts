import { requireRole, getProfile, UserError } from "@/lib/auth";
import { MODELS, readWithFallback } from "@/lib/reader";
import { PROMPT } from "@/lib/receipt";
import { admin, db } from "@/lib/supabase/server";

export const maxDuration = 120; // room to work down the model list
const DAILY_LIMIT = 30; // per person, so one account can't use up the free quota

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const me = await getProfile();
  if (!me) return fail("Sign in again.", 401);
  const body = await req.json().catch(() => null);
  const groupId = String(body?.groupId ?? "");
  const paths: string[] = Array.isArray(body?.paths) ? body.paths.map(String) : [];
  if (!paths.length || paths.length > 2 || !paths.every((p) => p.startsWith(`${groupId}/`) && !p.includes(".."))) return fail("Bad request.", 400);
  try {
    await requireRole(groupId);
  } catch (e) {
    if (e instanceof UserError) return fail(e.message, 403);
    throw e;
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("Receipt reading isn't set up yet. Enter the items by hand.", 503);

  const sb = admin();
  const { count } = await sb.from("scan_log").select("id", { count: "exact", head: true })
    .eq("user_id", me.id).gte("created_at", new Date(Date.now() - 864e5).toISOString());
  if ((count ?? 0) >= DAILY_LIMIT) return fail("Daily scan limit reached. Enter the items by hand.", 429);
  const { data: log } = await sb.from("scan_log").insert({ user_id: me.id }).select("id").single();

  const storage = (await db()).storage.from("receipts");
  const images = [];
  for (const path of paths) {
    const { data } = await storage.download(path);
    if (!data) return fail("Couldn't read the photo. Upload it again.", 400);
    images.push({ inline_data: { mime_type: "image/jpeg", data: Buffer.from(await data.arrayBuffer()).toString("base64") } });
  }
  const note = images.length > 1 ? "\nThe images are two overlapping parts of ONE receipt. List each line once." : "";
  const own = process.env.GEMINI_MODEL;
  const result = await readWithFallback([{ text: PROMPT + note }, ...images], key, own ? [...new Set([own, ...MODELS])] : MODELS);
  if ("receipt" in result) {
    await sb.from("scan_log").update({ ok: true }).eq("id", log?.id);
    return Response.json({ receipt: result.receipt });
  }
  if (result.status === 429) return fail("The free scan limit is used up for now. Enter the items by hand.", 502);
  if (result.status) return fail("The reader is busy. Try again in a minute, or enter the items by hand.", 502);
  return fail("Couldn't read that receipt. Enter the items by hand.", 422);
}
