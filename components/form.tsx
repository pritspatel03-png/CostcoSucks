"use client";
import { useActionState } from "react";
import type { Result } from "@/lib/actions/run";

/** Wraps a server action: disables while sending, shows what went wrong or what happened. */
export function Form({ action, children, className = "space-y-4", confirmText }: {
  action: (prev: Result, f: FormData) => Promise<Result>; children: React.ReactNode; className?: string; confirmText?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} onSubmit={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>
      <fieldset disabled={pending} className={`min-w-0 ${className}`}>
      {children}
      {state.error && <p role="alert" className="rounded-xl bg-blue p-3 text-sm font-semibold text-white">{state.error}</p>}
      {state.ok && <p role="status" className="break-words text-sm font-semibold text-link">{state.ok}</p>}
      </fieldset>
    </form>
  );
}
