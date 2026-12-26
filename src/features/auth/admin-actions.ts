"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  adminRegisterSchema,
  adminResetPasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  type AdminRegisterInput,
  type AdminResetPasswordInput,
  type ForgotPasswordInput,
  type LoginInput,
} from "@/features/auth/schemas";
import type { AuthActionResult } from "@/features/auth/types";
import { logServerError } from "@/lib/logging";
import { computeClientIpHash } from "@/lib/security/hash";
import {
  adminOrigin,
  adminPath,
  getAdminMode,
  resolveSurface,
  sanitizeAdminNextPath,
} from "@/lib/surface";
import { createClient } from "@/lib/supabase/server";

const GENERIC_LOGIN_ERROR = "Email atau kata sandi tidak valid.";
const GENERIC_RESET_SENT =
  "Jika akun admin terdaftar, tautan pengaturan ulang kata sandi telah dikirim ke email Anda.";
const INVITE_COOKIE_NAME = "vcom_admin_invite";

async function isOnAdminHostSurface(): Promise<boolean> {
  const h = await headers();
  if (h.get("x-vcom-surface") === "admin") return true;
  return resolveSurface(h.get("host")) === "admin";
}

async function getServerClientHash(): Promise<string> {
  const h = await headers();
  const rawIp =
    h.get("x-nf-client-connection-ip") ??
    h.get("x-forwarded-for") ??
    h.get("x-real-ip") ??
    "unknown";
  return computeClientIpHash(rawIp, process.env.WARRANTY_HASH_SALT ?? "");
}

export type PeekAdminInvitationResult =
  | { valid: true; email: string; expiresAt: string }
  | { valid: false };

/**
 * Memeriksa token undangan admin di server (hanya berlaku di host admin).
 * Token mentah tidak pernah disimpan di database; pencocokan dilakukan terhadap SHA-256 hash.
 */
export async function peekAdminInvitationServer(
  rawToken: string | undefined | null
): Promise<PeekAdminInvitationResult> {
  if (!(await isOnAdminHostSurface())) {
    return { valid: false };
  }

  const token = (rawToken ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return { valid: false };
  }

  const clientHash = await getServerClientHash();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "peek_admin_invitation" as never,
    {
      p_token: token,
      p_client_hash: clientHash,
    } as never
  );

  if (error || !data || typeof data !== "object") {
    return { valid: false };
  }

  const payload = data as {
    valid?: boolean;
    email?: string;
    expires_at?: string;
  };
  if (payload.valid !== true || !payload.email) {
    return { valid: false };
  }

  return {
    valid: true,
    email: payload.email,
    expiresAt: payload.expires_at ?? "",
  };
}

/**
 * Pendaftaran akun admin baru melalui tautan undangan sekali pakai (24 jam).
 * - Hanya dapat dipanggil dari host admin.
 * - Email TIDAK diterima dari browser; selalu diambil dari baris undangan valid di server.
 * - Peran 'admin' baru diberikan di server (claim_admin_invitation) setelah email terverifikasi.
 */
export async function adminRegisterWithInviteAction(
  input: AdminRegisterInput,
  captchaToken?: string
): Promise<AuthActionResult> {
  if (!(await isOnAdminHostSurface())) {
    return {
      success: false,
      message: "Pendaftaran admin hanya tersedia pada host pengelola resmi.",
    };
  }

  const parsed = adminRegisterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
    };
  }

  const cleanToken = parsed.data.token.trim().toLowerCase();
  const invite = await peekAdminInvitationServer(cleanToken);
  if (!invite.valid) {
    return {
      success: false,
      message:
        "Tautan undangan tidak valid, sudah digunakan, dibatalkan, atau telah melewati 24 jam.",
    };
  }

  const mode = getAdminMode();
  const securityPath = adminPath("/keamanan", mode);
  const callbackUrl = `${adminOrigin()}/api/auth/admin-callback?invite=${encodeURIComponent(cleanToken)}&next=${encodeURIComponent(securityPath)}`;

  // Simpan cookie cadangan HttpOnly host-only khusus jalur callback selama masa berlaku undangan
  const cookieStore = await cookies();
  cookieStore.set(INVITE_COOKIE_NAME, cleanToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/admin-callback",
    maxAge: 60 * 60 * 24,
  });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: invite.email,
    password: parsed.data.password,
    options: {
      captchaToken: captchaToken || undefined,
      emailRedirectTo: callbackUrl,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    logServerError({
      route: "/admin-auth/daftar",
      code: "admin_invite_signup_failed",
    });
    return {
      success: false,
      message:
        "Pendaftaran gagal diproses. Pastikan verifikasi keamanan selesai lalu coba lagi.",
    };
  }

  // Supabase mengembalikan identities kosong bila email sudah terdaftar sebelumnya
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    cookieStore.delete(INVITE_COOKIE_NAME);
    return {
      success: false,
      message:
        "Email ini sudah memiliki akun terdaftar. Gunakan email khusus pengelola baru atau ubah peran melalui pengelola utama.",
    };
  }

  // Bila pada lingkungan uji lokal auto-confirm aktif (email_confirmed_at langsung terisi + sesi aktif),
  // klaim undangan di server sekarang juga lalu arahkan ke pengaturan MFA.
  if (data.session && data.user?.email_confirmed_at) {
    const clientHash = await getServerClientHash();
    const { data: claimData } = await supabase.rpc(
      "claim_admin_invitation" as never,
      {
        p_token: cleanToken,
        p_client_hash: clientHash,
      } as never
    );
    cookieStore.delete(INVITE_COOKIE_NAME);

    const claim = (claimData ?? {}) as { ok?: boolean };
    if (claim.ok === true) {
      return {
        success: true,
        redirectTo: securityPath,
      };
    }

    await supabase.auth.signOut();
    return {
      success: false,
      message: "Undangan gagal diverifikasi di server.",
    };
  }

  return {
    success: true,
    message: `Tautan verifikasi telah dikirim ke ${invite.email}. Klik tautan di email tersebut untuk menyelesaikan aktivasi akun Admin dan mendaftarkan MFA.`,
  };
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

  const [{ data: mfaSetting }, { data: aalData }] = await Promise.all([
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "admin_mfa_required")
      .maybeSingle<{ value: unknown }>(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  const mode = getAdminMode();
  const safeNext = sanitizeAdminNextPath(nextPath);
  const mfaRequired = mfaSetting?.value === true || mode === "host";
  const currentAal = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";

  if (mfaRequired && currentAal !== "aal2") {
    return {
      success: true,
      redirectTo: `${adminPath("/keamanan", mode)}?next=${encodeURIComponent(safeNext)}`,
    };
  }

  return {
    success: true,
    redirectTo: safeNext,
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
  input: AdminResetPasswordInput
): Promise<AuthActionResult> {
  const parsed = adminResetPasswordSchema.safeParse(input);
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
