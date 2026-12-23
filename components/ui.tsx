import Link from "next/link";
import { money } from "@/lib/calculations";

export function Back({ href, children = "Back" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link href={href} className="link -ml-1 gap-1">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
      {children}
    </Link>
  );
}

/** Every screen: a column with in-content Back, one big headline, then content. */
export function Screen({ title, back, backLabel, lead, aside, children, index = true }: {
  title: React.ReactNode; back?: string; backLabel?: string; lead?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; index?: boolean;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:max-w-lg">
      <div className="flex min-h-11 items-center justify-between">{back ? <Back href={back}>{backLabel}</Back> : <span />}{aside}</div>
      <h1 className="mt-6">{title}</h1>
      {lead && <p className="mt-3 text-lg text-soft">{lead}</p>}
      <div className="mt-8 space-y-10">{children}</div>
      {index && <p className="mt-12 text-center"><Link href="/screens" className="link text-sm">All screens</Link></p>}
    </main>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  );
}

const shade = ["#2a62f5", "#1c43ad", "#5786ff", "#163489"];
export function Avatar({ name, on = true, size = 40 }: { name: string; on?: boolean; size?: number }) {
  const n = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <span aria-hidden className="inline-grid shrink-0 place-items-center rounded-full font-bold"
      style={{ width: size, height: size, fontSize: size * 0.4, ...(on ? { background: shade[n % 4], color: "#fff" } : { boxShadow: "inset 0 0 0 2px var(--line)", color: "var(--soft)" }) }}>
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-4 text-soft">{children}</p>;

export function ExpenseRow({ id, store, date, total, currency, note, photo }: { id: string; store: string; date: string; total: number; currency: string; note: string; photo?: string | null }) {
  return (
    <Link href={`/expenses/${id}`} className="row">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl bg-raise object-cover" />}
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{store}</span><span className="block text-sm text-soft">{dateLabel(date)}, {note}</span></span>
      <span className="num font-bold">{money(total, currency)}</span>
    </Link>
  );
}

export const dateLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
