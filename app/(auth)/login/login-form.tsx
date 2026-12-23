"use client";
import { useState } from "react";
import { Form } from "@/components/form";
import { emailLink, signIn } from "@/lib/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  return (
    <div className="space-y-3">
      <Form action={signIn}>
        <input type="hidden" name="next" value={next} />
        <label className="block"><span className="label">Email</span>
          <input className="input" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block"><span className="label">Password</span>
          <input className="input" name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn w-full">Sign in</button>
      </Form>
      <div className="flex flex-wrap justify-between gap-x-4">
        {([["magiclink", "Email me a sign-in link"], ["recovery", "Forgot password"]] as const).map(([type, text]) => (
          <Form key={type} action={emailLink} className="space-y-2">
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="type" value={type} />
            <button className="link">{text}</button>
          </Form>
        ))}
      </div>
    </div>
  );
}
