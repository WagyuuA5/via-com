import { NextResponse, type NextRequest } from "next/server";
import { logServerError } from "@/lib/logging";
import { computeClientIpHash } from "@/lib/security/hash";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { adminPath, getAdminMode } from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";

const INVITE_COOKIE_NAME = "vcom_admin_invite";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const mode = getAdminMode();
  const code = searchParams.get("code");
  const defaultNext = adminPath("/", mode);
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), defaultNext);
  const loginPath = mode === "host" ? adminPath("/login", "host") : "/login";

  const rawInvite =
    searchParams.get("invite")?.trim() ||
    request.cookies.get(INVITE_COOKIE_NAME)?.value?.trim() ||
    "";
  const inviteToken = /^[0-9a-f]{64}$/i.test(rawInvite)
    ? rawInvite.toLowerCase()
    : null;

  const clearInviteCookie = (res: NextResponse) => {
    res.cookies.delete({
      name: INVITE_COOKIE_NAME,
      path: "/api/auth/admin-callback",
    });
    return res;
  };

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        // Bila callback berasal dari verifikasi email undangan admin,
        // klaim peran admin secara atomik di server (memeriksa token_hash, email terverifikasi, & masa berlaku 24 jam).
        if (inviteToken) {
          const rawIp =
            request.headers.get("x-nf-client-connection-ip") ??
            request.headers.get("x-forwarded-for") ??
            request.headers.get("x-real-ip") ??
            "unknown";
          const clientHash = computeClientIpHash(
            rawIp,
            process.env.WARRANTY_HASH_SALT ?? ""
          );

          const { data: claimData, error: claimErr } = await supabase.rpc(
            "claim_admin_invitation" as never,
            {
              p_token: inviteToken,
              p_client_hash: clientHash,
            } as never
          );

          const claim = (claimData ?? {}) as { ok?: boolean; code?: string };
          if (claimErr || claim.ok !== true) {
            logServerError({
              route: "/api/auth/admin-callback",
              code: `admin_invite_claim_rejected_${claim.code ?? "rpc_error"}`,
            });
          } else {
            return clearInviteCookie(
              NextResponse.redirect(
                `${origin}${adminPath("/keamanan", mode)}`
              )
            );
          }
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle<{ role: "user" | "admin" }>();

        if (profile?.role === "admin") {
          return clearInviteCookie(NextResponse.redirect(`${origin}${nextPath}`));
        }

        await supabase.auth.signOut();
        logServerError({
          route: "/api/auth/admin-callback",
          code: "non_admin_callback_rejected",
        });
      }
    }
  }

  return clearInviteCookie(NextResponse.redirect(`${origin}${loginPath}`));
}
