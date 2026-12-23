import { Submit } from "@/components/pending";
import { Form } from "@/components/form";
import { Screen } from "@/components/ui";
import { confirmLink } from "@/lib/actions/auth";

// A button, not an automatic sign-in: mail scanners open links and would use it up.
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash = "", type = "" } = await searchParams;
  return (
    <Screen title="Almost in" back="/login" index={false}>
      <Form action={confirmLink}>
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        <Submit className="btn w-full">{type === "recovery" ? "Choose a new password" : "Sign me in"}</Submit>
      </Form>
    </Screen>
  );
}
