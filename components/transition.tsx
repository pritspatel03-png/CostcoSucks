"use client";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";

let last: string | null = null; // only ever set in the browser
const depth = (path: string) => (path === "/home" ? 0 : path.split("/").length - 1);

/** Screens slide forward when you go deeper and back when you return. */
export function Transition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const way = useMemo(() => (last === null ? "up" : depth(path) < depth(last) ? "back" : "forward"), [path]);
  useEffect(() => {
    last = path;
  }, [path]);
  return <div key={path} className={`screen screen-${way}`}>{children}</div>;
}
