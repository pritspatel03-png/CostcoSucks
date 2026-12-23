"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/client";

async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.82));
}

export function Scanner({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [paths, setPaths] = useState<string[]>([]);

  const go = (draft: object) => {
    sessionStorage.setItem(`draft:${groupId}`, JSON.stringify(draft));
    router.push(`/expenses/new/review?group=${groupId}&scan=1`);
  };

  async function read() {
    setError("");
    let uploaded: string[] = [];
    try {
      setBusy("Uploading photo…");
      const storage = browserClient().storage.from("receipts");
      uploaded = await Promise.all(files.map(async (f) => {
        const path = `${groupId}/${crypto.randomUUID()}.jpg`;
        const { error } = await storage.upload(path, await shrink(f), { contentType: "image/jpeg" });
        if (error) throw error;
        return path;
      }));
      setPaths(uploaded);
    } catch {
      setBusy("");
      return setError("The photo didn't upload. Check your connection, or type the items in.");
    }
    setBusy("Reading the items…");
    const res = await fetch("/api/scan-receipt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ groupId, paths: uploaded }) }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setBusy("");
    if (res?.ok && json?.receipt) return go({ receipt: json.receipt, receiptPath: uploaded[0] });
    setError(json?.error ?? "Couldn't reach the reader. Type the items in.");
  }

  return (
    <div className="space-y-4">
      <label className="grid min-h-56 cursor-pointer place-items-center rounded-3xl border-2 border-dashed border-line p-6 text-center focus-within:outline-3 focus-within:outline-link">
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { setFiles([...(e.target.files ?? [])].slice(0, 2)); setError(""); }} />
        <span>
          <span className="block font-display text-2xl font-bold">{files.length ? `${files.length} ${files.length > 1 ? "photos" : "photo"} ready` : "Add photo"}</span>
          <span className="mt-1 block text-soft">{files.length ? "Tap to change" : "Camera or library"}</span>
        </span>
      </label>
      <button className="btn w-full" disabled={!files.length || !!busy} aria-busy={!!busy} onClick={read}>{busy || "Read receipt"}</button>
      {error && <p role="alert" className="rounded-xl bg-blue p-3 text-sm font-semibold text-white">{error}</p>}
      {error && paths.length > 0 && <button className="btn btn-line w-full" onClick={() => go({ receiptPath: paths[0] })}>Type items, keep the photo</button>}
      <p className="text-center"><Link href={`/expenses/new/review?group=${groupId}`} className="link">Type it in instead</Link></p>
    </div>
  );
}
