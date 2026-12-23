import { Sidebar } from "@/components/sidebar";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="md:flex">
      <Sidebar />
      <main className="mx-auto min-w-0 max-w-3xl lg:max-w-7xl lg:px-10 flex-1 space-y-10 px-5 pb-16 pt-6 md:pt-10">{children}</main>
    </div>
  );
}
