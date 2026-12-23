import { test } from "node:test";
import assert from "node:assert/strict";
import { readWithFallback } from "../lib/reader.ts";

const good = () => Response.json({ candidates: [{ content: { parts: [{ text: '{"items":[{"name":"Milk","price":1}]}' }] } }] });
const run = async (...replies: (() => Response)[]) => {
  const asked: string[] = [];
  const send = (async (url: string) => (asked.push(url.match(/models\/(.+):/)![1]), replies[asked.length - 1]())) as typeof fetch;
  return { out: await readWithFallback([], "key", ["a", "b", "c"], send), asked };
};
const busy = (status: number) => () => new Response("", { status });

test("a busy or retired model hands over to the next", async () => {
  const { out, asked } = await run(busy(503), busy(404), good);
  assert.deepEqual(asked, ["a", "b", "c"]);
  assert.ok("receipt" in out);
});

test("it stops at the first good answer, and reports why when all fail", async () => {
  assert.deepEqual((await run(good)).asked, ["a"]);
  assert.deepEqual((await run(busy(503), busy(503), busy(429))).out, { status: 429 });
  const junk = () => Response.json({ candidates: [] });
  assert.deepEqual((await run(junk, junk, junk)).out, { status: 0 });
});

test("Gemma's thinking is ignored and it isn't asked for a JSON response type", async () => {
  let sent = "";
  const send = (async (_: string, init: RequestInit) => {
    sent = String(init.body);
    return Response.json({ candidates: [{ content: { parts: [{ text: "hmm", thought: true }, { text: '```json\n{"items":[]}\n```' }] } }] });
  }) as typeof fetch;
  assert.ok("receipt" in (await readWithFallback([], "key", ["gemma-x"], send)));
  assert.ok(!sent.includes("responseMimeType"));
});
