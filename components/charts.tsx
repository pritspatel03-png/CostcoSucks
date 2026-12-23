"use client";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/calculations";

const colors = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
const tip = { contentStyle: { background: "var(--raise)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--ink)" }, itemStyle: { color: "var(--ink)" }, labelStyle: { color: "var(--soft)" } };

export function Months({ data, currency, label = "My share" }: { data: { month: string; cents: number }[]; currency: string; label?: string }) {
  const rows = data.map((d) => ({ ...d, label: new Date(`${d.month}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" }) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ left: 0, right: 0, top: 8 }}>
        <XAxis dataKey="label" tick={{ fill: "var(--soft)", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
        <YAxis hide />
        <Tooltip {...tip} cursor={{ fill: "var(--raise)" }} formatter={(v) => [money(Number(v), currency), label]} />
        <Bar dataKey="cents" radius={[8, 8, 0, 0]} isAnimationActive={false}>
          {rows.map((r, i) => <Cell key={r.month} fill={i === rows.length - 1 ? "var(--c1)" : "var(--c2)"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, currency }: { data: { name: string; cents: number }[]; currency: string }) {
  return (
    <>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="cents" nameKey="name" innerRadius={60} outerRadius={95} stroke="var(--bg)" strokeWidth={3} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}
          </Pie>
          <Tooltip {...tip} formatter={(v) => money(Number(v), currency)} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="rows mt-2">
        {data.map((d, i) => (
          <li key={d.name} className="flex justify-between py-2"><span className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: colors[i % colors.length] }} />{d.name}</span><span className="num">{money(d.cents, currency)}</span></li>
        ))}
      </ul>
    </>
  );
}
