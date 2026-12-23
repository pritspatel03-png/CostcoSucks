import { Form } from "@/components/form";
import { Avatar, Empty, Screen, Section, dateLabel } from "@/components/ui";
import { recordSettlement } from "@/lib/actions/expenses";
import { requireUser } from "@/lib/auth";
import { centsToInput, money, simplify } from "@/lib/calculations";
import { groupNet, members, myGroups, names } from "@/lib/data";
import { db, must } from "@/lib/supabase/server";

export default async function Settle() {
  const me = await requireUser();
  const groups = await myGroups(me.id);
  const info = await Promise.all(groups.map(async (g) => {
    const people = await members(g.id);
    const manage = people.find((p) => p.id === me.id)?.role !== "member";
    return { g, who: names(people), manage, debts: simplify(await groupNet(g.id)) };
  }));
  const history = groups.length
    ? must(await (await db()).from("settlements").select("*").in("group_id", groups.map((g) => g.id)).order("created_at", { ascending: false }).limit(20))
    : [];
  const open = info.filter((i) => i.debts.length);

  return (
    <Screen title="Settle up" back="/home" lead={open.length ? "The fewest payments that make everyone square." : "Everyone is square."}>
      {open.map(({ g, who, manage, debts }) => (
        <Section key={g.id} title={g.name}>
          <div className="space-y-3">
            {debts.map((d) => {
              const mine = d.from === me.id || d.to === me.id;
              return (
                <div key={d.from + d.to} className="rounded-3xl bg-raise p-5">
                  <div className="flex items-center gap-2"><Avatar name={who(d.from)} /><span className="min-w-0 font-semibold">{d.from === me.id ? "You pay" : `${who(d.from)} pays`} {d.to === me.id ? "you" : who(d.to)}</span></div>
                  <p className="figure mt-3 text-5xl">{money(d.cents, g.currency)}</p>
                  {(mine || manage) && (
                    <details className="mt-2">
                      <summary className="link">Record a payment</summary>
                      <Form action={recordSettlement} className="mt-2 space-y-3">
                        <input type="hidden" name="groupId" value={g.id} /><input type="hidden" name="from" value={d.from} /><input type="hidden" name="to" value={d.to} />
                        <div className="grid grid-cols-2 gap-2">
                          <label><span className="label">Amount</span><input className="input num !bg-bg" name="amount" inputMode="decimal" defaultValue={centsToInput(d.cents)} required /></label>
                          <label><span className="label">How</span><select className="input !bg-bg" name="method"><option>e-transfer</option><option>cash</option><option>other</option></select></label>
                        </div>
                        <button className="btn w-full">Mark as paid</button>
                      </Form>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      ))}
      <Section title="Payments">
        <div className="rows">
          {history.map((s) => {
            const i = info.find((x) => x.g.id === s.group_id)!;
            return <div key={s.id} className="row"><span><span className="block font-semibold">{i.who(s.from_user)} paid {i.who(s.to_user)}</span>
              <span className="text-sm text-soft">{dateLabel(s.created_at.slice(0, 10))}, {s.method}, {i.g.name}</span></span><span className="num font-bold">{money(s.amount_cents, i.g.currency)}</span></div>;
          })}
          {!history.length && <Empty>No payments recorded yet.</Empty>}
        </div>
      </Section>
    </Screen>
  );
}
