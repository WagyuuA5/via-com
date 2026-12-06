/**
 * Verifikasi server-side Cloudflare Turnstile.
 * - Menggunakan `TURNSTILE_SECRET_KEY` (khusus server, JANGAN pernah diberi prefix NEXT_PUBLIC_).
 * - Bila `TURNSTILE_SECRET_KEY` terisi -> WAJIB lolos verifikasi Cloudflare siteverify.
 * - Bila `NEXT_PUBLIC_TURNSTILE_SITE_KEY` terisi tetapi secret kosong -> fail-closed (tolak).
 * - Bila keduanya kosong (pengembangan lokal/staging tanpa Turnstile) -> dilewati secara eksplisit.
 */

export type TurnstileVerifyResult = {
  ok: boolean;
  skipped?: boolean;
  error?: string;
};

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

  if (!secret) {
    if (siteKey) {
      return {
        ok: false,
        error: "Konfigurasi keamanan Turnstile di server belum lengkap.",
      };
    }
    return { ok: true, skipped: true };
  }

  const cleanedToken = token?.trim() ?? "";
  if (!cleanedToken) {
    return {
      ok: false,
      error: "Verifikasi anti-bot (Turnstile) wajib diselesaikan.",
    };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: cleanedToken,
    });
    if (remoteIp && remoteIp !== "unknown") {
      body.set("remoteip", remoteIp.split(",")[0]?.trim() ?? "");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        error: "Gagal memverifikasi token keamanan. Silakan coba lagi.",
      };
    }

    const data = (await res.json()) as { success?: boolean };
    if (data.success !== true) {
      return {
        ok: false,
        error: "Verifikasi anti-bot gagal atau kedaluwarsa. Muat ulang dan coba lagi.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Layanan verifikasi anti-bot tidak dapat dijangkau. Coba lagi.",
    };
  }
}
