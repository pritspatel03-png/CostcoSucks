import Link from "next/link";
import { SignOutIcon } from "@/components/icons";
import { Submit } from "@/components/pending";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, Empty, ExpenseRow, Screen, Section } from "@/components/ui";
import { signOut } from "@/lib/actions/auth";
import { requireUser } from "@/lib/auth";
import { money, simplify } from "@/lib/calculations";
import { groupNet, members, myGroups, names, recentExpenses } from "@/lib/data";

export default async function Home() {
  const me = await requireUser();
  const groups = await myGroups(me.id);
  const [info, recent] = await Promise.all([
    Promise.all(groups.map(async (g) => {
      const [net, list] = await Promise.all([groupNet(g.id), members(g.id)]);
      return { g, net, who: names(list) };
    })),
    recentExpenses(groups.map((g) => g.id), 5),
  ]);
  const totals = new Map<string, number>();
  for (const { g, net } of info) totals.set(g.currency, (totals.get(g.currency) ?? 0) + (net.get(me.id) ?? 0));
  const [currency, total] = [...totals].find(([, v]) => v) ?? ["CAD", 0];
  const debts = info.flatMap(({ g, net, who }) => simplify(net).filter((d) => d.from === me.id || d.to === me.id)
    .map((d) => ({ g, d, other: who(d.from === me.id ? d.to : d.from) })));

  return (
    <main className="mx-auto max-w-md px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))] sm:max-w-lg">
      <div className="flex items-center justify-between gap-3">
        <Link href="/profile" className="flex min-h-11 items-center gap-3 font-semibold"><Avatar name={me.name} />{me.name}</Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <form action={signOut}><Submit className="btn btn-line btn-sm"><SignOutIcon />Sign out</Submit></form>
        </div>
      </div>

      <h1 className="mt-10">
        <span className="block text-2xl font-bold tracking-tight text-soft">{total > 0 ? "You're owed" : total < 0 ? "You owe" : "You're all square"}</span>
        <span className="figure mt-2 block text-[clamp(3.5rem,20vw,6rem)] leading-none">{money(Math.abs(total), currency)}</span>
      </h1>
      {[...totals].filter(([c, v]) => c !== currency && v).map(([c, v]) => (
        <p key={c} className="mt-2 text-soft">{v > 0 ? "Also owed" : "Also owing"} {money(Math.abs(v), c)} {c}</p>
      ))}

      <div className="mt-8 grid grid-cols-2 gap-3">
        <Link href="/expenses/new" className="btn">Add expense</Link>
        <Link href="/settle" className="btn btn-line">Who owes who</Link>
      </div>

      <div className="mt-12 space-y-10">
        {debts.length > 0 && (
          <Section title="Between you">
            <div className="rows">
              {debts.map(({ g, d, other }) => (
                <Link key={g.id + d.from + d.to} href="/settle" className="row">
                  <span className="flex items-center gap-3"><Avatar name={other} />
                    <span><span className="block font-semibold">{d.from === me.id ? `You owe ${other}` : `${other} owes you`}</span><span className="text-sm text-soft">{g.name}</span></span></span>
                  <span className="num font-bold">{money(d.cents, g.currency)}</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        <Section title="Your groups" action={<Link href="/groups" className="link">New group</Link>}>
          {groups.length ? (
            <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
              {info.map(({ g, net }) => {
                const mine = net.get(me.id) ?? 0;
                return (
                  <Link key={g.id} href={`/groups/${g.id}`} className="flex min-h-32 w-40 shrink-0 flex-col justify-between rounded-3xl bg-raise p-4">
                    <span className="font-display text-xl font-bold leading-tight">{g.name}</span>
                    <span className="text-sm text-soft">{mine ? `${mine > 0 ? "Owed" : "Owe"} ${money(Math.abs(mine), g.currency)}` : "Square"}</span>
                  </Link>
                );
              })}
            </div>
          ) : <Empty>Start a group for your house or a trip, then invite people by email.</Empty>}
        </Section>

        <Section title="Latest bills" action={<Link href="/expenses" className="link">See all</Link>}>
          {recent.length ? (
            <div className="rows">
              {recent.map((e) => {
                const i = info.find((x) => x.g.id === e.group_id)!;
                return <ExpenseRow key={e.id} id={e.id} store={e.store} date={e.expense_date} total={e.total_cents} currency={i.g.currency} note={i.g.name} />;
              })}
            </div>
          ) : <Empty>No bills yet. Scan your first receipt.</Empty>}
        </Section>

        <div className="rows">
          <Link href="/expenses" className="row"><span className="font-semibold">Past bills</span><span className="text-sm text-soft">Photos and splits</span></Link>
          <Link href="/calendar" className="row"><span className="font-semibold">Calendar</span><span className="text-sm text-soft">Spending by day</span></Link>
          <Link href="/stats" className="row"><span className="font-semibold">My stats</span><span className="text-sm text-soft">Your own share</span></Link>
          <Link href="/install" className="row"><span className="font-semibold">Add to Home Screen</span><span className="text-sm text-soft">One tap next time</span></Link>
          {me.platform_role === "admin" && <Link href="/admin" className="row"><span className="font-semibold">Admin</span><span className="text-sm text-soft">People and groups</span></Link>}
        </div>
      </div>
      <p className="mt-12 text-center"><Link href="/screens" className="link text-sm">All screens</Link></p>
    </main>
  );
}
