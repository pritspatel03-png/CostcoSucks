import { Submit } from "@/components/pending";
import Link from "next/link";
import { Form } from "@/components/form";
import { Screen } from "@/components/ui";
import { acceptInvite, findInvite, signOut } from "@/lib/actions/auth";
import { getProfile } from "@/lib/auth";
import { admin } from "@/lib/supabase/server";

export default async function AcceptInvite({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const invite = token ? await findInvite(token) : null;
  if (!invite)
    return (
      <Screen title="Invite expired" lead="Ask your group admin to resend it." index={false}>
        <Link href="/login" className="btn w-full">Sign in</Link>
      </Screen>
    );
  const me = await getProfile();
  const existing = !me && (await admin().from("profiles").select("id").eq("email", invite.email).maybeSingle()).data;
  return (
    <Screen title={`Join ${invite.groups?.name ?? "costosucks"}`} lead={`Invite for ${invite.email}`} index={false}>
      {me && me.email !== invite.email ? (
        <form action={signOut} className="space-y-4"><p>You&apos;re signed in as {me.email}.</p><Submit className="btn w-full">Sign out</Submit></form>
      ) : existing ? (
        <Link href={`/login?next=${encodeURIComponent(`/accept-invite?token=${token}`)}`} className="btn w-full">Sign in to join</Link>
      ) : (
        <Form action={acceptInvite}>
          <input type="hidden" name="token" value={token} />
          {!me && (<>
            <label className="block"><span className="label">Your name</span><input className="input" name="name" defaultValue={invite.name} autoComplete="name" required /></label>
            <label className="block"><span className="label">Create a password (8 characters or more)</span><input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
          </>)}
          <button className="btn w-full">Join</button>
        </Form>
      )}
    </Screen>
  );
}
