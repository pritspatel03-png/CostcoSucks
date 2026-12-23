"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Avatar } from "./ui";
import { saveExpense } from "@/lib/actions/expenses";
import { billShares, centsToInput, money, parseMoney, splitItem, totalGap, TOLERANCE, type SplitMode } from "@/lib/calculations";
import type { ScannedReceipt } from "@/lib/receipt";

type Item = { key: string; name: string; qty: number; price: string; category: string; taxable: boolean | null; users: string[]; mode: SplitMode; values: Record<string, string> };
export type Initial = {
  id: string; store: string; date: string; time?: string | null; category: string; tax: number; tip: number; discount: number; total: number;
  payments: { user: string; cents: number }[];
  items: { name: string; qty: number; price: number; category: string; taxable: boolean | null; mode: SplitMode; users: string[]; values: Record<string, number> }[];
};

const input = (c: number) => (c ? centsToInput(c) : "");
const cents = (s: string) => (s.trim() === "" ? 0 : parseMoney(s));

export function Editor({ groupId, currency, categories, people, me, today, initial, scanned, fromAdmin }: {
  groupId: string; currency: string; categories: string[]; people: { id: string; name: string }[]; me: string; today: string; initial?: Initial; scanned?: boolean; fromAdmin?: boolean;
}) {
  const everyone = people.map((p) => p.id);
  const blank = (): Item => ({ key: crypto.randomUUID(), name: "", qty: 1, price: "", category: "", taxable: null, users: everyone, mode: "equal", values: {} });

  const [store, setStore] = useState(initial?.store ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  const [category, setCategory] = useState(initial?.category ?? categories[0]);
  const [items, setItems] = useState<Item[]>(() =>
    initial?.items.map((i, n) => ({
      ...i, key: String(n), price: centsToInput(i.price),
      values: i.mode === "custom" ? Object.fromEntries(Object.entries(i.values).map(([k, v]) => [k, centsToInput(v)])) : {},
    })) ?? [{ ...blank(), key: "first" }]);
  const [tax, setTax] = useState(input(initial?.tax ?? 0));
  const [tip, setTip] = useState(input(initial?.tip ?? 0));
  const [discount, setDiscount] = useState(input(initial?.discount ?? 0));
  const [total, setTotal] = useState(initial ? centsToInput(initial.total) : ""); // empty = follow the items
  const [payments, setPayments] = useState(initial?.payments.map((p) => ({ user: p.user, amount: centsToInput(p.cents) })) ?? [{ user: me, amount: "" }]);
  const [time, setTime] = useState(initial?.time ?? "");
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [pending, start] = useTransition();

  // Pick up what the scanner read.
  useEffect(() => {
    if (!scanned) return;
    const raw = sessionStorage.getItem(`draft:${groupId}`);
    if (!raw) return;
    const { receipt, receiptPath } = JSON.parse(raw) as { receipt?: ScannedReceipt; receiptPath?: string };
    setReceiptPath(receiptPath ?? null);
    if (!receipt) return;
    setStore(receipt.store ?? "");
    if (receipt.date) setDate(receipt.date);
    setTime(receipt.time ?? "");
    if (receipt.items.length) setItems(receipt.items.map((i) => ({ ...blank(), name: i.name, qty: i.qty, price: centsToInput(i.price), taxable: i.taxable })));
    setTax(input(receipt.tax));
    setTip(input(receipt.tip));
    setDiscount(input(receipt.discount));
    setTotal(receipt.total === null ? "" : centsToInput(receipt.total));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const prices = items.map((i) => cents(i.price));
  const [t, tp, d] = [cents(tax), cents(tip), cents(discount)];
  const sumItems = prices.reduce<number>((a, b) => a + (b ?? 0), 0);
  const computed = sumItems - (d ?? 0) + (t ?? 0) + (tp ?? 0);
  const bill = total.trim() === "" ? computed : (parseMoney(total) ?? NaN);
  const gap = totalGap({ items: [sumItems], tax: t ?? 0, tip: tp ?? 0, discount: d ?? 0, total: bill });
  const mismatch = !(Math.abs(gap) <= TOLERANCE);

  const values = (i: Item) => Object.fromEntries(i.users.map((u) => [u, i.mode === "percent" ? Number(i.values[u] || 0) : (parseMoney(i.values[u] || "0") ?? NaN)]));

  // Live preview with the same functions the server uses.
  const preview = useMemo(() => {
    try {
      return billShares(items.map((i) => ({ splits: splitItem(parseMoney(i.price || "0")!, i.users, i.mode, values(i)) })), bill);
    } catch {
      return null;
    }
  }, [items, bill]); // eslint-disable-line react-hooks/exhaustive-deps

  const single = payments.length === 1;
  const paid = single ? bill : payments.reduce((a, p) => a + (cents(p.amount) ?? NaN), 0);

  function save(allowDuplicate = false) {
    setError("");
    if ([...prices, t, tp, d].some((c) => c === null) || Number.isNaN(bill)) return setError("One of the amounts isn't a number.");
    if ([...prices, t, tp, d, bill].some((c) => c! < 0)) return setError("Amounts can't be negative. Use Discount for money off.");
    // A successful save redirects and never comes back here, so drop the scan draft first.
    const key = `draft:${groupId}`;
    const draft = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    start(async () => {
      const res = await saveExpense({
        id: initial?.id, groupId, store, date, time, category,
        items: items.map((i, n) => ({ name: i.name, qty: i.qty, price: prices[n]!, category: i.category || category, taxable: i.taxable, users: i.users, mode: i.mode, values: values(i) })),
        tax: t!, tip: tp!, discount: d!, total: bill,
        payments: single ? [{ user: payments[0].user, cents: bill }] : payments.map((p) => ({ user: p.user, cents: cents(p.amount) ?? 0 })),
        receiptPath, allowDuplicate,
      }, fromAdmin);
      if (res?.error) {
        if (draft) sessionStorage.setItem(key, draft);
        setError(res.error);
        setDuplicate(!!res.duplicate);
      }
    });
  }

  const money_ = (c: number) => money(c, currency);
  const amount = (label: string, value: string, onChange: (v: string) => void, placeholder = "0.00") => (
    <label><span className="label">{label}</span><input className="input num" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>
  );

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <label className="block"><span className="label">Store</span><input className="input" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Costco" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0"><span className="label">Date</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="min-w-0"><span className="label">Time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label className="min-w-0"><span className="label">Category</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {[...new Set([...categories, category])].map((c) => <option key={c}>{c}</option>)}
            </select></label>
        </div>
      </div>

      <div className="receipt">
        <ul className="rows">
          {items.map((i, n) => (
            <li key={i.key} className="space-y-3 py-4">
              <div className="flex gap-2">
                <input className="input min-w-0 flex-1 font-semibold" aria-label={`Item ${n + 1} name`} placeholder="Item" value={i.name} onChange={(e) => set(i.key, { name: e.target.value })} />
                <input className="input num !w-28 text-right" aria-label={`Item ${n + 1} price`} inputMode="decimal" placeholder="0.00" value={i.price} onChange={(e) => set(i.key, { price: e.target.value })} />
              </div>
              <div role="group" aria-label={`Who had ${i.name || `item ${n + 1}`}`} className="flex flex-wrap gap-2">
                {people.map((p) => {
                  const on = i.users.includes(p.id);
                  return (
                    <button type="button" key={p.id} aria-pressed={on} className="flex min-w-12 cursor-pointer flex-col items-center gap-1 text-xs"
                      onClick={() => set(i.key, { users: on ? i.users.filter((u) => u !== p.id) : everyone.filter((u) => u === p.id || i.users.includes(u)) })}>
                      <Avatar name={p.name} on={on} size={44} />
                      <span className={`max-w-16 truncate ${on ? "font-bold" : "text-soft"}`}>{p.name}</span>
                    </button>
                  );
                })}
              </div>
              <details>
                <summary className="link text-sm">
                  {i.users.length === 0 ? "Nobody yet" : i.mode !== "equal" ? "Uneven split" : i.users.length === 1 ? "All theirs" : `Split ${i.users.length} ways`}, more options
                </summary>
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="min-w-0"><span className="label">Split by</span>
                      <select className="input" value={i.mode} onChange={(e) => set(i.key, { mode: e.target.value as SplitMode, values: {} })}>
                        <option value="equal">Equal parts</option><option value="custom">Amounts</option><option value="percent">Percent</option>
                      </select></label>
                    <label className="min-w-0"><span className="label">Quantity</span>
                      <input className="input" type="number" min="0" step="any" value={i.qty} onChange={(e) => set(i.key, { qty: Number(e.target.value) })} /></label>
                  </div>
                  <label className="block"><span className="label">Item category</span>
                    <select className="input" value={i.category || category} onChange={(e) => set(i.key, { category: e.target.value })}>
                      {[...new Set([...categories, i.category || category])].map((c) => <option key={c}>{c}</option>)}
                    </select></label>
                  {i.mode !== "equal" && i.users.map((u) => (
                    <label key={u} className="flex items-center justify-between gap-3">
                      <span>{people.find((p) => p.id === u)?.name} {i.mode === "percent" ? "%" : ""}</span>
                      <input className="input num !w-28 text-right" inputMode="decimal" value={i.values[u] ?? ""} onChange={(e) => set(i.key, { values: { ...i.values, [u]: e.target.value } })} />
                    </label>
                  ))}
                  {items.length > 1 && <button type="button" className="link" onClick={() => setItems((l) => l.filter((x) => x.key !== i.key))}>Remove item</button>}
                </div>
              </details>
            </li>
          ))}
        </ul>
        <button type="button" className="link" onClick={() => setItems((l) => [...l, blank()])}>Add another item</button>
        <p className="text-sm text-soft">Money off goes in Discount. Amounts can&apos;t be negative.</p>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {amount("Tax", tax, setTax)}
          {amount("Tip", tip, setTip)}
          {amount("Discount", discount, setDiscount)}
        </div>
        {amount("Total on the receipt", total, setTotal, centsToInput(computed))}
        {mismatch && (
          <p role="alert" className="rounded-xl bg-blue p-3 text-sm font-semibold text-white">
            {Number.isNaN(bill) ? "The total isn't a number." : `The total is ${money_(Math.abs(gap))} ${gap > 0 ? "more" : "less"} than the items, tax and tip. Fix a line before saving.`}
          </p>
        )}
      </div>

      <div>
        <h2 className="mb-3">Who paid?</h2>
        <div className="space-y-2">
          {payments.map((p, n) => (
            <div key={n} className="flex gap-2">
              <select className="input min-w-0 flex-1" aria-label={`Payer ${n + 1}`} value={p.user} onChange={(e) => setPayments((l) => l.map((x, k) => (k === n ? { ...x, user: e.target.value } : x)))}>
                {people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <input className="input num !w-28 text-right" aria-label={`Amount paid by payer ${n + 1}`} inputMode="decimal" disabled={single}
                value={single ? (Number.isNaN(bill) ? "" : centsToInput(bill)) : p.amount}
                onChange={(e) => setPayments((l) => l.map((x, k) => (k === n ? { ...x, amount: e.target.value } : x)))} />
              {!single && <button type="button" className="link px-2" onClick={() => setPayments((l) => l.filter((_, k) => k !== n))} aria-label={`Remove payer ${n + 1}`}>Remove</button>}
            </div>
          ))}
        </div>
        {payments.length < people.length && (
          <button type="button" className="link" onClick={() => setPayments((l) => {
            const next = people.find((p) => !l.some((x) => x.user === p.id))!;
            return [...(l.length === 1 ? [{ ...l[0], amount: "" }] : l), { user: next.id, amount: "" }];
          })}>Add another payer</button>
        )}
        {!single && paid !== bill && <p className="text-sm font-semibold text-link">{Number.isNaN(paid) ? "Check the amounts paid." : `${money_(Math.abs(bill - paid))} ${paid < bill ? "still to assign" : "over the total"}`}</p>}
      </div>

      <div aria-live="polite">
        <h2 className="mb-2">Each share</h2>
        {preview ? (
          <div className="rows">
            {preview.map((s) => {
              const name = people.find((p) => p.id === s.user)?.name ?? "";
              return <div key={s.user} className="row"><span className="flex items-center gap-3"><Avatar name={name} />{name}</span><span className="figure text-2xl">{money_(s.cents)}</span></div>;
            })}
          </div>
        ) : <p className="text-soft">Give every item a price and at least one person.</p>}
      </div>

      <div className="space-y-3">
        {error && <p role="alert" className="rounded-xl bg-blue p-3 text-sm font-semibold text-white">{error}</p>}
        {duplicate && <button type="button" className="btn btn-line w-full" disabled={pending} onClick={() => save(true)}>Save anyway</button>}
        <button type="button" className="btn w-full" disabled={pending} aria-busy={pending} onClick={() => save()}>{pending ? "Saving…" : "Save bill"}</button>
      </div>
    </div>
  );
}
