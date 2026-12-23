// Month grid for the spending calendar. Dates are plain YYYY-MM-DD strings, so no time zones.
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = Sunday
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export const isMonth = (s: string | undefined): s is string => /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(s ?? "");

/** "18:42" to "6:42 p.m." */
export function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
}

/** Short enough for a phone-width day cell: 4.50, 45, 1.2k */
export function compact(cents: number): string {
  if (cents >= 100000) return `${(cents / 100000).toFixed(1)}k`;
  return cents >= 1000 ? String(Math.round(cents / 100)) : (cents / 100).toFixed(2);
}
