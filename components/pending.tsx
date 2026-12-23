"use client";
import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

/** Submit button for a plain server-action form: spins until the server answers. */
export function Submit({ children, className }: { children: React.ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} aria-busy={pending}>{children}</button>;
}

/** Inside a <Link>: shows a spinner in place of the content while the next screen loads. */
export function LinkSpinner({ children }: { children: React.ReactNode }) {
  return useLinkStatus().pending ? <span className="spinner" /> : children;
}
