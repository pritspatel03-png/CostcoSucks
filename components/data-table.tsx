"use client";
import { useState } from "react";

export type Column = { label: string; right?: boolean; sort?: boolean };
export type TableRow = {
  id: string;
  cells: React.ReactNode[];
  sort: (string | number)[]; // one value per column
  search: string;
  tags: Record<string, string>; // value for each filter
};
export type Filter = { key: string; label: string; options: { value: string; label: string }[] };

export function DataTable({ columns, rows, filters = [], initial = {}, start = { column: 0, down: true }, noun }: {
  columns: Column[]; rows: TableRow[]; filters?: Filter[]; initial?: Record<string, string>; start?: { column: number; down: boolean }; noun: string;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(initial);
  const [order, setOrder] = useState(start);
  const q = query.trim().toLowerCase();
  const shown = rows
    .filter((r) => r.search.toLowerCase().includes(q) && filters.every((f) => !picked[f.key] || r.tags[f.key] === picked[f.key]))
    .sort((a, b) => {
      const x = a.sort[order.column];
      const y = b.sort[order.column];
      const by = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return order.down ? -by : by;
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1"><span className="label">Search {noun}</span>
          <input className="input !min-h-11" type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        {filters.map((f) => (
          <label key={f.key}><span className="label">{f.label}</span>
            <select className="input !min-h-11 !w-auto" value={picked[f.key] ?? ""} onChange={(e) => setPicked({ ...picked, [f.key]: e.target.value })}>
              <option value="">All</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
        ))}
      </div>
      <p className="text-sm text-soft" role="status">{shown.length} of {rows.length} {noun}</p>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={c.label} className={c.right ? "right" : ""} aria-sort={order.column === i ? (order.down ? "descending" : "ascending") : undefined}>
                  {c.sort === false ? c.label : (
                    <button type="button" className="min-h-8 cursor-pointer font-semibold hover:text-ink" onClick={() => setOrder({ column: i, down: order.column === i ? !order.down : false })}>
                      {c.label}
                      <svg width="10" height="12" viewBox="0 0 10 12" className="ml-1 inline" aria-hidden>
                        <path d="M5 0 9 5H1z" fill="currentColor" opacity={order.column === i && !order.down ? 1 : 0.3} />
                        <path d="M5 12 1 7h8z" fill="currentColor" opacity={order.column === i && order.down ? 1 : 0.3} />
                      </svg>
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>{r.cells.map((cell, i) => <td key={i} className={columns[i].right ? "right" : ""}>{cell}</td>)}</tr>
            ))}
            {!shown.length && <tr><td colSpan={columns.length} className="text-soft">Nothing matches. Clear the search or filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
