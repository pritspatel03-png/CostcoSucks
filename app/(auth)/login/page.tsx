import { redirect } from "next/navigation";
import { Screen } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { getProfile } from "@/lib/auth";
import { configured } from "@/lib/config";
import { LoginForm } from "./login-form";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/" } = await searchParams;
  if (await getProfile()) redirect("/");
  return (
    <Screen title="Who had the rice?" lead="costosucks splits the bill by what each person actually took." aside={<ThemeToggle />} index={false}>
      {configured ? <LoginForm next={next} /> : <p>Setup isn&apos;t finished: add the Supabase keys from .env.example, then redeploy.</p>}
      <p className="text-soft">costosucks is invite only. Ask someone in your household to add your email.</p>
    </Screen>
  );
}
