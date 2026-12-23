export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON);
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");
// Households are in Canada, so "today" and month boundaries follow Toronto time.
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
