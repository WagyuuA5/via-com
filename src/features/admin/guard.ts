import { redirect } from "next/navigation";
import { adminPath, getAdminMode } from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";
import type { AdminSessionContext } from "./types";

export class AdminAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminAuthError";
  }
}

/**
 * Verifikasi terpusat untuk seluruh halaman dan Server Action /admin.
 * Memastikan:
 * 1. User terautentikasi (getUser()).
 * 2. Profil memiliki role = 'admin'.
 * 3. Bila app_settings.admin_mfa_required = true, sesi wajib berada pada AAL2.
 */
export async function requireAdmin(options?: {
  allowAal1ForMfaPage?: boolean;
  mode?: "redirect" | "throw";
}): Promise<AdminSessionContext> {
  const mode = options?.mode ?? "redirect";
  const allowAal1 = options?.allowAal1ForMfaPage ?? false;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (mode === "throw") {
      throw new AdminAuthError("Sesi tidak valid. Silakan masuk kembali.");
    }
    const adminMode = getAdminMode();
    const loginPath = adminMode === "host" ? adminPath("/login", "host") : "/login";
    redirect(`${loginPath}?next=${encodeURIComponent(adminPath("/", adminMode))}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle<{ role: "user" | "admin"; full_name: string | null }>();

  if (!profile || profile.role !== "admin") {
    if (mode === "throw") {
      throw new AdminAuthError("Akses ditolak: hanya untuk admin.");
    }
    const adminMode = getAdminMode();
    redirect(adminMode === "host" ? adminPath("/login", "host") : "/");
  }

  const [{ data: mfaSetting }, { data: aalData }] = await Promise.all([
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "admin_mfa_required")
      .maybeSingle<{ value: unknown }>(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  const mfaRequired =
    mfaSetting?.value === true || getAdminMode() === "host";
  const currentAal =
    aalData?.currentLevel === "aal2" ? ("aal2" as const) : ("aal1" as const);

  if (mfaRequired && currentAal !== "aal2" && !allowAal1) {
    if (mode === "throw") {
      throw new AdminAuthError(
        "Verifikasi MFA (AAL2) diwajibkan sebelum melakukan perubahan admin."
      );
    }
    redirect(adminPath("/keamanan"));
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    fullName: profile.full_name || user.email || "Admin",
    role: "admin",
    aal: currentAal,
    mfaRequired,
  };
}
