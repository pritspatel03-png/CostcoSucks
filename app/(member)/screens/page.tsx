import Link from "next/link";
import { Screen } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export default async function Screens() {
  const me = await requireUser();
  const list = [["/home", "Home"], ["/groups", "Groups"], ["/expenses/new", "Add expense or scan"], ["/expenses", "Bills"], ["/settle", "Settle up"],
    ["/calendar", "Calendar"], ["/stats", "My stats"], ["/profile", "Profile"], ["/install", "Add to Home Screen"], ...(me.platform_role === "admin" ? [["/admin", "Admin"]] : [])];
  return (
    <Screen title="All screens" back="/home" index={false}>
      <nav className="rows">{list.map(([href, name]) => <Link key={href} href={href} className="row font-display text-xl font-bold">{name}</Link>)}</nav>
    </Screen>
  );
}
