"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarIcon, HomeIcon, MoneyIcon, ProfileIcon, StatsIcon } from "./icons";
import { LinkSpinner } from "./pending";

const tabs = [["/home", "Home", HomeIcon], ["/settle", "Money", MoneyIcon], ["/calendar", "Calendar", CalendarIcon], ["/stats", "Stats", StatsIcon], ["/profile", "Profile", ProfileIcon]] as const;

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-5 sm:max-w-lg">
        {tabs.map(([href, text, Icon]) => {
          const on = path === href;
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? "text-ink" : "text-soft"}`}>
              <span className={`grid h-7 w-14 place-items-center rounded-full ${on ? "bg-blue text-white" : ""}`}><LinkSpinner><Icon /></LinkSpinner></span>
              {text}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
