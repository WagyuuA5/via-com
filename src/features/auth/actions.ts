"use server";

import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { env } from "@/lib/env";
import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "./schemas";
import type { AuthActionResult } from "./types";

function localizePath(path: string, locale: string): string {
  if (locale === "en") {
    if (path === "/en" || path.startsWith("/en/")) return path;
    return path === "/" ? "/en" : `/en${path}`;
  }
  return path;
}

function sanitizeNextPath(nextPath: string | undefined, locale: string): string {
  return sanitizeRedirectPath(nextPath, localizePath("/akun", locale));
}

export async function loginAction(
  input: LoginInput,
  nextPath?: string,
  captchaToken?: string
): Promise<AuthActionResult> {
  const t = await getTranslations("auth");
  const parsed = loginSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? t("invalidCredentials"),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error || !data.user) {
    // Pesan generik agar tidak membocorkan apakah email terdaftar
    return {
      success: false,
      message: t("invalidCredentials"),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle<{ role: "user" | "admin" }>();

  const locale = await getLocale();
  const safeNext = sanitizeNextPath(nextPath, locale);
  const defaultAccountPath = localizePath("/akun", locale);
  const destination =
    profile?.role === "admin" && safeNext === defaultAccountPath
      ? "/admin"
      : safeNext;

  return {
    success: true,
    redirectTo: destination,
  };
}

export async function registerAction(
  input: RegisterInput,
  captchaToken?: string
): Promise<AuthActionResult> {
  const t = await getTranslations("auth");
  const parsed = registerSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? t("genericError"),
    };
  }

  const locale = await getLocale();
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      captchaToken: captchaToken || undefined,
      emailRedirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(localizePath("/akun", locale))}`,
      data: {
        full_name: parsed.data.fullName,
        company_name: parsed.data.companyName || null,
        phone: parsed.data.phone || null,
        // Role TIDAK pernah dikirim dari form; trigger database memaksa 'user'.
      },
    },
  });

  if (error) {
    // Jangan bocorkan status apakah email sudah terdaftar
    return {
      success: true,
      message: t("emailVerifiedInfo"),
    };
  }

  return {
    success: true,
    message: t("emailVerifiedInfo"),
  };
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput
): Promise<AuthActionResult> {
  const t = await getTranslations("auth");
  const parsed = forgotPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? t("genericError"),
    };
  }

  const locale = await getLocale();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(localizePath("/reset-password", locale))}`,
  });

  // Selalu kembalikan pesan sukses generik agar tidak membocorkan email terdaftar
  return {
    success: true,
    message: t("forgotSentInfo"),
  };
}

export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const t = await getTranslations("auth");
  const parsed = resetPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? t("genericError"),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      success: false,
      message: t("genericError"),
    };
  }

  const locale = await getLocale();
  return {
    success: true,
    message: t("resetSuccessInfo"),
    redirectTo: localizePath("/login", locale),
  };
}

export async function logoutAction(): Promise<void> {
  const locale = await getLocale();
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(localizePath("/login", locale));
}
