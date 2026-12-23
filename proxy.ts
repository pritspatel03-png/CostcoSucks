import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configured, SUPABASE_ANON, SUPABASE_URL } from "./lib/config";

// Keeps the Supabase session cookie fresh. Permissions are checked in pages and actions.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!configured) return response;
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        all.forEach((c) => request.cookies.set(c.name, c.value));
        response = NextResponse.next({ request });
        all.forEach((c) => response.cookies.set(c.name, c.value, c.options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/((?!_next/|icons/|manifest|favicon|api/cron).*)"] };
