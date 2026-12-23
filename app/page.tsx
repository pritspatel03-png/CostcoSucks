import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function Root() {
  redirect((await requireUser()).platform_role === "admin" ? "/admin" : "/home");
}
