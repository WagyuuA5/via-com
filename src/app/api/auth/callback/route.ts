import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/akun");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
  }

  const isEn = nextPath === "/en" || nextPath.startsWith("/en/");
  return NextResponse.redirect(`${origin}${isEn ? "/en/login" : "/login"}`);
}
