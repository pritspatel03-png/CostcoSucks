// Asks Gemini to read a receipt. The free tier is often busy (503), so a failed
// model hands over to the next one instead of giving up.
import { parseReceipt, type ScannedReceipt } from "./receipt.ts";

// Flash-Lite first (under a second), then Flash (accurate but can take 35s), then
// Google's open-weight Gemma. All three tiers use the same key.
export const MODELS = ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemma-4-31b-it"];
const patience = (model: string) => (model.includes("lite") ? 15_000 : model.startsWith("gemma") ? 25_000 : 45_000);

export async function readWithFallback(parts: object[], key: string, models = MODELS, send: typeof fetch = fetch): Promise<{ receipt: ScannedReceipt } | { status: number }> {
  let status = 0; // 0: answered, but with nothing usable
  for (const model of models) {
    try {
      const res = await send(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        // Gemma isn't promised to support a JSON response type; the prompt asks for JSON anyway.
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, ...(model.startsWith("gemma") ? {} : { responseMimeType: "application/json" }) } }),
        signal: AbortSignal.timeout(patience(model)), // worst case fits inside the route's maxDuration
      });
      if (!res.ok) {
        status = res.status;
        console.error("gemini", model, res.status);
        continue;
      }
      const json = await res.json();
      const answer = json.candidates[0].content.parts.filter((x: { thought?: boolean }) => !x.thought).map((x: { text?: string }) => x.text ?? "").join("");
      return { receipt: parseReceipt(answer) };
    } catch (e) {
      status = 0;
      console.error("scan attempt failed:", model, e instanceof Error ? e.message : e);
    }
  }
  return { status };
}
