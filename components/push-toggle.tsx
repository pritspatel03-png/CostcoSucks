"use client";
import { useEffect, useState } from "react";
import { removePush, savePush } from "@/lib/actions/push";

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Re-registers a device that already allowed notifications, e.g. after signing out and back in. */
export function PushSync() {
  useEffect(() => {
    void navigator.serviceWorker?.getRegistration()
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => sub && savePush(sub.toJSON()))
      .catch(() => {});
  }, []);
  return null;
}

export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"checking" | "unsupported" | "blocked" | "off" | "on">("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      // Saving again moves a shared phone to whoever is signed in now.
      setState(sub && (await savePush(sub.toJSON())) ? "on" : "off");
    })().catch(() => setState("off"));
  }, []);

  async function flip() {
    setBusy(true);
    setError("");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (state === "on") {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await removePush(sub.endpoint);
          await sub.unsubscribe();
        }
        setState("off");
      } else if ((await Notification.requestPermission()) !== "granted") {
        setState(Notification.permission === "denied" ? "blocked" : "off");
      } else {
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
        if (!(await savePush(sub.toJSON()))) throw new Error("not saved");
        setState("on");
      }
    } catch {
      setError("That didn't work on this device. Try again in a moment.");
    }
    setBusy(false);
  }

  if (!publicKey) return <p className="text-soft">Phone notifications aren&apos;t set up yet.</p>;
  if (state === "unsupported") return <p className="text-soft">This browser can&apos;t show notifications. On iPhone, add the app to your Home Screen first, then open it from there.</p>;
  if (state === "blocked") return <p className="text-soft">Notifications are blocked. Allow them for costosucks in your phone&apos;s settings.</p>;
  return (
    <div className="space-y-2">
      <button type="button" role="switch" aria-checked={state === "on"} disabled={busy || state === "checking"} aria-busy={busy} onClick={flip}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 font-semibold disabled:cursor-wait">
        Notifications on this phone
        <span aria-hidden className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${state === "on" ? "bg-blue" : "bg-line"}`}>
          <span className={`size-6 rounded-full bg-white transition-transform ${state === "on" ? "translate-x-6" : ""}`} />
        </span>
      </button>
      {error && <p role="alert" className="rounded-xl bg-blue p-3 text-sm font-semibold text-white">{error}</p>}
    </div>
  );
}
