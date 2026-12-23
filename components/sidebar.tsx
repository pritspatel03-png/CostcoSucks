"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./theme-toggle";
import { signOut } from "@/lib/actions/auth";

const links = [["/admin", "Overview"], ["/admin/people", "People"], ["/admin/transactions", "Transactions"], ["/admin/groups", "Groups"], ["/admin/settings", "Settings"]];

/** Admin only. A fixed column on wide screens, a slide-in panel on phones. */
export function Sidebar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, []);
  const on = (href: string) => (href === "/admin" ? path === href : path.startsWith(href) || (href === "/admin/transactions" && path.startsWith("/admin/bills")));
  return (
    <>
      <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:hidden">
        <button type="button" className="btn btn-line btn-sm" aria-expanded={open} aria-controls="admin-menu" onClick={() => setOpen(true)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          Menu
        </button>
      </div>
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <aside id="admin-menu" className={`fixed inset-y-0 left-0 z-20 w-64 flex-col gap-1 overflow-y-auto border-r border-line bg-bg p-4 pt-[max(1.25rem,env(safe-area-inset-top))] md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 ${open ? "flex" : "hidden"}`}>
        <p className="mb-4 px-3 font-display text-2xl font-extrabold tracking-tight">costosucks</p>
        <nav aria-label="Admin" className="flex flex-col gap-1">
          {links.map(([href, text]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={on(href) ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-xl px-3 font-semibold ${on(href) ? "bg-blue text-white" : "hover:bg-raise"}`}>{text}</Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <Link href="/home" className="link px-3">My own home</Link>
          <ThemeToggle />
          <form action={signOut}><button className="btn btn-sm w-full">Sign out</button></form>
        </div>
      </aside>
    </>
  );
}
