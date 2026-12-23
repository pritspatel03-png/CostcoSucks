import { Form } from "@/components/form";
import { saveSettings } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { admin, must } from "@/lib/supabase/server";

export default async function Settings() {
  await requireAdmin();
  const settings = must(await admin().from("site_settings").select("*").single());
  return (
    <>
      <h1>Settings</h1>
      <Form action={saveSettings}>
        <label className="block"><span className="label">Default currency</span>
          <select className="input" name="currency" defaultValue={settings.currency}>{["CAD", "USD", "EUR", "GBP", "INR"].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className="label">Default categories, separated by commas</span><input className="input" name="categories" defaultValue={settings.categories.join(", ")} required /></label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="email_enabled" defaultChecked={settings.email_enabled} className="size-5 accent-blue" />Send notification emails</label>
        <button className="btn w-full">Save settings</button>
      </Form>
    </>
  );
}
