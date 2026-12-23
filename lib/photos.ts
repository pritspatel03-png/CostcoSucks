import type { SupabaseClient } from "@supabase/supabase-js";

// A long receipt is two photos. The bill stores the first path; the second sits beside it as "-2".
export const photoPath = (groupId: string, id: string, n: number) => `${groupId}/${id}${n ? "-2" : ""}.jpg`;

type Signer = Pick<SupabaseClient, "storage">;

/** Short-lived links to a bill's photos, in order. A missing second photo is simply left out. */
export async function receiptPhotos(client: Signer, path: string | null): Promise<string[]> {
  if (!path) return [];
  const { data } = await client.storage.from("receipts").createSignedUrls([path, path.replace(/\.jpg$/, "-2.jpg")], 600);
  return data?.flatMap((d) => (!d.error && d.signedUrl ? [d.signedUrl] : [])) ?? [];
}
