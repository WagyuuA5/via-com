"use server";

import { redirect } from "next/navigation";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
} from "@/features/auth/schemas";
import type { AuthActionResult } from "@/features/auth/types";
import { logServerError } from "@/lib/logging";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { adminOrigin, adminPath, getAdminMode } from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";

const GENERIC_LOGIN_ERROR = "Email atau kata sandi tidak valid.";
const GENERIC_RESET_SENT =
  "Jika akun admin terdaftar, tautan pengaturan ulang kata sandi telah dikirim ke email Anda.";

export function sanitizeAdminNextPath(nextPath?: string | null): string {
  const mode = getAdminMode();
  const fallback = adminPath("/", mode);
  const safe = sanitizeRedirectPath(nextPath ?? undefined, fallback);
  if (mode === "host" && (safe === "/admin" || safe.startsWith("/admin/"))) {
    return adminPath(safe, "host");
  }
  return safe;
}

export async function adminLoginAction(
  input: LoginInput,
  nextPath?: string,
  captchaToken?: string
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? GENERIC_LOGIN_ERROR,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error || !data.user) {
    return { success: false, message: GENERIC_LOGIN_ERROR };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle<{ role: "user" | "admin" }>();

  if (profile?.role !== "admin") {
    // Batalkan sesi segera agar pengguna biasa tidak pernah memegang sesi di host admin
    await supabase.auth.signOut();
    logServerError({
      route: "/admin-auth/login",
      code: "non_admin_login_rejected",
    });
    return { success: false, message: GENERIC_LOGIN_ERROR };
  }

  return {
    success: true,
    redirectTo: sanitizeAdminNextPath(nextPath),
  };
}

export async function adminForgotPasswordAction(
  input: ForgotPasswordInput,
  captchaToken?: string
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Email tidak valid.",
    };
  }

  const mode = getAdminMode();
  const callbackUrl = `${adminOrigin()}/api/auth/admin-callback?next=${encodeURIComponent(adminPath("/reset-password", mode))}`;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl,
    captchaToken: captchaToken || undefined,
  });

  // Selalu kembalikan pesan generik agar tidak membocorkan keberadaan akun admin
  return {
    success: true,
    message: GENERIC_RESET_SENT,
  };
}

export async function adminResetPasswordAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Kata sandi tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Sesi pemulihan tidak valid atau telah kedaluwarsa.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle<{ role: "user" | "admin" }>();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    logServerError({
      route: "/admin-auth/reset-password",
      code: "non_admin_reset_rejected",
    });
    return {
      success: false,
      message: "Sesi pemulihan tidak valid atau telah kedaluwarsa.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      success: false,
      message: "Gagal memperbarui kata sandi. Silakan coba lagi.",
    };
  }

  return {
    success: true,
    redirectTo: adminPath("/"),
  };
}

export async function adminLogoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const mode = getAdminMode();
  redirect(mode === "host" ? adminPath("/login", "host") : "/login");
}
