import { assertAdminHostInProduction } from "@/lib/surface";

const rawSiteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

// Fail-fast di sisi server saat produksi bila ADMIN_HOST kosong
if (typeof window === "undefined") {
  assertAdminHostInProduction(process.env);
}

export const env = {
  siteUrl: rawSiteUrl,
  appUrl: rawSiteUrl,
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "Via Computama",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
} as const;

export function hasSupabaseEnv(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export function getRequiredSupabaseEnv(): {
  url: string;
  anonKey: string;
} {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Environment variable Supabase belum diisi. Lengkapi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local."
    );
  }

  return {
    url: env.supabaseUrl,
    anonKey: env.supabaseAnonKey,
  };
}

const DEV_WARRANTY_HASH_SALT =
  "DEV-ONLY-WARRANTY-HASH-SALT-DO-NOT-USE-IN-PRODUCTION";

/**
 * Mengambil garam rahasia server untuk hashing IP rate-limit (garansi & kontak).
 * Di produksi (NODE_ENV === "production") WAJIB diisi minimal 32 karakter tanpa nilai bawaan.
 * Buat nilai aman dengan: `openssl rand -hex 32`
 */
export function getWarrantyHashSalt(): string {
  const raw = process.env.WARRANTY_HASH_SALT?.trim() ?? "";

  if (process.env.NODE_ENV === "production") {
    if (raw.length < 32) {
      throw new Error(
        "WARRANTY_HASH_SALT wajib diisi minimal 32 karakter di produksi (buat dengan: openssl rand -hex 32). Jangan pernah commit ke git."
      );
    }
    return raw;
  }

  return raw.length >= 32 ? raw : DEV_WARRANTY_HASH_SALT;
}
