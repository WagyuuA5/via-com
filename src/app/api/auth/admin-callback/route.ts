import { NextResponse, type NextRequest } from "next/server";
import { logServerError } from "@/lib/logging";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { adminPath, getAdminMode } from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const mode = getAdminMode();
  const code = searchParams.get("code");
  const defaultNext = adminPath("/", mode);
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), defaultNext);
  const loginPath = mode === "host" ? adminPath("/login", "host") : "/login";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle<{ role: "user" | "admin" }>();

        if (profile?.role === "admin") {
          return NextResponse.redirect(`${origin}${nextPath}`);
        }

        await supabase.auth.signOut();
        logServerError({
          route: "/api/auth/admin-callback",
          code: "non_admin_callback_rejected",
        });
      }
    }
  }

  return NextResponse.redirect(`${origin}${loginPath}`);
}
