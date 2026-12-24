import { Submit } from "@/components/pending";
import Link from "next/link";
import { PushToggle } from "@/components/push-toggle";
import { Form } from "@/components/form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Screen, Section } from "@/components/ui";
import { signOut } from "@/lib/actions/auth";
import { changeEmail, saveProfile, setPassword } from "@/lib/actions/profile";
import { requireUser } from "@/lib/auth";
import { pushKey } from "@/lib/push";

export default async function Profile({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const me = await requireUser();
  const { reset } = await searchParams;
  const password = (
    <Section title={reset ? "Choose a new password" : "Password"}>
      <Form action={setPassword}>
        <label className="block"><span className="label">New password</span><input className="input" name="password" type="password" minLength={8} autoComplete="new-password" required /></label>
        <button className="btn btn-line w-full">Update password</button>
      </Form>
    </Section>
  );
  return (
    <Screen title="Profile" back="/home" lead={me.email} aside={<ThemeToggle />}>
      {reset && password}
      <PushToggle publicKey={pushKey()} />
      <Form action={saveProfile}>
        <label className="block"><span className="label">Name</span><input className="input" name="name" defaultValue={me.name} required /></label>
        <fieldset>
          <legend className="label mt-2">Tell me when (email and phone)</legend>
          {([["added", "I'm added to a group"], ["expense", "A new bill includes me"], ["edited", "A bill I'm on changes"], ["settled", "A payment is recorded"], ["weekly", "My weekly summary is ready"]] as const).map(([k, text]) => (
            <label key={k} className="flex min-h-11 items-center gap-3"><input type="checkbox" name={k} defaultChecked={me.notify[k] !== false} className="size-5 accent-blue" />{text}</label>
          ))}
        </fieldset>
        <button className="btn w-full">Save</button>
      </Form>
      <Section title="Sign-in email">
        <Form action={changeEmail}>
          <label className="block"><span className="label">New email</span><input className="input" name="email" type="email" autoComplete="off" required /></label>
          <label className="block"><span className="label">New email again</span><input className="input" name="again" type="email" autoComplete="off" required /></label>
          <label className="block"><span className="label">Your password</span><input className="input" name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn btn-line w-full">Change email</button>
        </Form>
      </Section>
      {!reset && password}
      <div className="rows">
        <Link href="/install" className="row font-semibold">Add to Home Screen</Link>
        <form action={signOut}><Submit className="row w-full cursor-pointer font-semibold">Sign out</Submit></form>
      </div>
    </Screen>
  );
}
