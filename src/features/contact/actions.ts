"use server";

import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { getWarrantyHashSalt } from "@/lib/env";
import { computeClientIpHash } from "@/lib/security/hash";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createPublicClient } from "@/lib/supabase/public";
import {
  contactMessageSchema,
  MIN_CONTACT_FILL_MS,
  type ContactMessageInput,
  type ContactSubmitResult,
} from "./schemas";

export async function submitContactAction(
  input: ContactMessageInput & { turnstileToken?: string }
): Promise<ContactSubmitResult> {
  const locale = (await getLocale()) === "en" ? "en" : "id";
  const parsed = contactMessageSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        (locale === "en"
          ? "Please check your form fields."
          : "Periksa kembali isian formulir Anda."),
      fieldErrors,
    };
  }

  const genericOkMsg =
    locale === "en"
      ? "Thank you! Your message has been received. Our team will respond during operating hours."
      : "Terima kasih! Pesan Anda telah kami terima. Tim kami akan merespons pada jam operasional.";

  // Honeypot & waktu minimum pengisian di sisi server (tolak diam-diam tanpa bocor detail)
  const elapsedMs = Date.now() - parsed.data.startedAt;
  if (
    (parsed.data.website && parsed.data.website.trim().length > 0) ||
    elapsedMs < MIN_CONTACT_FILL_MS
  ) {
    return { success: true, message: genericOkMsg };
  }

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for") ?? hdrs.get("x-real-ip") ?? "unknown";

  const turnstile = await verifyTurnstileToken(input.turnstileToken, ip);
  if (!turnstile.ok) {
    return {
      success: false,
      message:
        turnstile.error ??
        (locale === "en"
          ? "Security verification failed. Please try again."
          : "Verifikasi keamanan gagal. Silakan coba lagi."),
    };
  }

  const clientHash = computeClientIpHash(ip, getWarrantyHashSalt());

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("submit_contact_message" as never, {
    p_name: parsed.data.name,
    p_email: parsed.data.email,
    p_phone: parsed.data.phone || null,
    p_company: parsed.data.company || null,
    p_subject: parsed.data.subject,
    p_message: parsed.data.message,
    p_locale: locale,
    p_client_hash: clientHash,
  } as never);

  if (error || !data) {
    return {
      success: false,
      message:
        locale === "en"
          ? "Unable to send your message right now. Please try again later."
          : "Pesan tidak dapat dikirim saat ini. Silakan coba beberapa saat lagi.",
    };
  }

  const res = data as unknown as { accepted?: boolean; rate_limited?: boolean };
  if (res.rate_limited) {
    return {
      success: false,
      rateLimited: true,
      message:
        locale === "en"
          ? "Too many messages sent recently. Please wait before trying again."
          : "Terlalu banyak pesan dikirim dalam waktu singkat. Silakan tunggu sebelum mencoba kembali.",
    };
  }

  return { success: true, message: genericOkMsg };
}
