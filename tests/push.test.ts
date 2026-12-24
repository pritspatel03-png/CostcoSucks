import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { isPushEndpoint } from "../lib/push-hosts.ts";

test("only real push services can be registered", () => {
  for (const ok of ["https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/QOx", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://db5p.notify.windows.com/w/?token=1"]) assert.ok(isPushEndpoint(ok), ok);
  for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.example/x", "https://evil.example/fcm.googleapis.com", "https://fcm.googleapis.com:8443/x", "nonsense", undefined]) assert.equal(isPushEndpoint(bad), false, String(bad));
});

test("the service worker shows the message and opens the bill when tapped", async () => {
  const on: Record<string, (e: unknown) => void> = {};
  const shown: unknown[] = [];
  const opened: string[] = [];
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    URL,
    self: {
      addEventListener: (name: string, fn: (e: unknown) => void) => (on[name] = fn),
      location: { origin: "https://site.example" },
      registration: { showNotification: async (title: string, o: { body: string; data: { url: string } }) => shown.push([title, o.body, o.data.url]) },
      clients: { matchAll: async () => [], openWindow: async (u: string) => opened.push(u) },
    },
  });
  let wait: Promise<unknown> = Promise.resolve();
  const waitUntil = (p: Promise<unknown>) => (wait = p);
  on.push({ data: { json: () => ({ title: "New bill", body: "Costco", url: "/expenses/1" }) }, waitUntil });
  await wait;
  on.notificationclick({ notification: { close() {}, data: { url: "/expenses/1" } }, waitUntil });
  await wait;
  assert.deepEqual(shown, [["New bill", "Costco", "/expenses/1"]]);
  assert.deepEqual(opened, ["https://site.example/expenses/1"]);
});
