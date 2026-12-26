"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  changeEmailSchema,
  changePasswordSchema,
  privacyRequestSchema,
  profileUpdateSchema,
  type ChangePasswordInput,
  type ProfileUpdateInput,
} from "./schemas";
import type { AccountActionResult, PrivacyRequestType } from "./types";

export async function updateProfileAction(
  input: ProfileUpdateInput
): Promise<AccountActionResult> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Periksa data profil Anda.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
      company_name: parsed.data.companyName || null,
      job_title: parsed.data.jobTitle || null,
    } as never)
    .eq("id", user.id);

  if (error) {
    return { success: false, message: "Gagal memperbarui profil." };
  }

  revalidatePath("/akun");
  revalidatePath("/akun/profil");
  return { success: true, message: "Profil berhasil diperbarui." };
}

export async function changePasswordAction(
  input: ChangePasswordInput
): Promise<AccountActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Periksa kata sandi yang Anda isi.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  // Wajib verifikasi kata sandi lama sebelum mengubah password
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyErr) {
    return {
      success: false,
      message: "Kata sandi saat ini tidak sesuai.",
      fieldErrors: { currentPassword: "Kata sandi saat ini tidak sesuai." },
    };
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateErr) {
    return {
      success: false,
      message: "Gagal memperbarui kata sandi. Silakan coba lagi.",
    };
  }

  return { success: true, message: "Kata sandi berhasil diperbarui." };
}

export async function changeEmailAction(input: {
  newEmail: string;
}): Promise<AccountActionResult> {
  const parsed = changeEmailSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Email tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const locale = await getLocale();
  const nextPath = locale === "en" ? "/en/akun/profil" : "/akun/profil";

  const { error } = await supabase.auth.updateUser(
    { email: parsed.data.newEmail },
    {
      emailRedirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(nextPath)}`,
    }
  );

  if (error) {
    return {
      success: false,
      message:
        "Permintaan perubahan email tidak dapat diproses saat ini. Pastikan email valid dan coba lagi.",
    };
  }

  return {
    success: true,
    message:
      "Tautan konfirmasi telah dikirim ke alamat email baru Anda. Email lama tetap berlaku hingga konfirmasi selesai.",
  };
}

export async function signOutAllDevicesAction(): Promise<void> {
  const locale = await getLocale();
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect(locale === "en" ? "/en/login" : "/login");
}

export async function createPrivacyRequestAction(input: {
  type: PrivacyRequestType;
  note?: string;
}): Promise<AccountActionResult> {
  const parsed = privacyRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Periksa data permintaan privasi.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, message: "Silakan masuk terlebih dahulu." };
  }

  const { error } = await supabase.rpc("create_privacy_request" as never, {
    p_type: parsed.data.type,
    p_note: parsed.data.note || null,
  } as never);

  if (error) {
    return {
      success: false,
      message: error.message || "Gagal mengajukan permintaan privasi.",
    };
  }

  revalidatePath("/akun/privasi");
  return {
    success: true,
    message:
      "Permintaan privasi Anda telah dicatat dan akan ditinjau oleh tim kami.",
  };
}
