// Turns the model's JSON into integer cents. The model only reads; it never calculates.
export type ScannedReceipt = {
  store: string | null;
  date: string | null;
  time: string | null;
  items: { name: string; qty: number; price: number; taxable: boolean | null }[];
  tax: number;
  tip: number;
  discount: number;
  total: number | null;
};

export const PROMPT = `You are a receipt reader. Return JSON only, no markdown. Schema:
{store:string|null, date:string|null, time:string|null, currency:string,
 items:[{name:string, qty:number, price:number, taxable:boolean|null}],
 subtotal:number|null, tax:number|null, tip:number|null,
 discount:number|null, total:number|null}
Rules: prices exactly as printed; discounts as positive numbers in discount;
do not guess unreadable values, use null; do not calculate anything;
date as YYYY-MM-DD; time is the purchase time as 24-hour HH:MM;
merge quantity lines (2 x 3.97) into one item with qty 2 and price 7.94.`;

const cents = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e7 ? Math.round(v * 100) : null);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);

/** "9:05" or "18:42:10" to "HH:MM"; anything else is no time at all. */
export function clockTime(v: unknown): string | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(typeof v === "string" ? v.trim() : "");
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

/** Throws if the text is not a usable receipt. */
export function parseReceipt(raw: string): ScannedReceipt {
  const j = JSON.parse(raw.replace(/^\s*```(?:json)?|```\s*$/g, ""));
  if (!j || !Array.isArray(j.items)) throw new Error("no items");
  const date = text(j.date);
  const lines = j.items.slice(0, 200).map((i: Record<string, unknown>) => ({
    name: text(i?.name) ?? "Unreadable item",
    qty: typeof i?.qty === "number" && i.qty > 0 ? i.qty : 1,
    price: cents(i?.price) ?? 0,
    taxable: typeof i?.taxable === "boolean" ? i.taxable : null,
  })) as ScannedReceipt["items"];
  const off = lines.reduce((a, i) => a + Math.max(0, -i.price), 0); // coupons printed as negative lines
  const positive = (v: unknown) => Math.max(0, cents(v) ?? 0);
  return {
    time: clockTime(j.time),
    store: text(j.store),
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : null,
    items: lines.filter((i) => i.price >= 0),
    tax: positive(j.tax),
    tip: positive(j.tip),
    // The reader may list a coupon both as a line and as the discount; the total check flags that.
    discount: Math.abs(cents(j.discount) ?? 0) || off,
    total: cents(j.total) === null ? null : positive(j.total),
  };
}
