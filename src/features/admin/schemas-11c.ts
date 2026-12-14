import { z } from "zod";

export const SITE_CONTENT_KEYS = ["home_hero", "announcement_bar"] as const;
export type SiteContentKey = (typeof SITE_CONTENT_KEYS)[number];

export const FAQ_GROUPS = [
  "home",
  "delivery",
  "service",
  "warranty",
  "rental",
] as const;
export type FaqGroupKey = (typeof FAQ_GROUPS)[number];

export const CONTENT_LOCALES = ["id", "en"] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];

const safeRelativeOrHttpUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v),
    "Tautan harus diawali /, http://, atau https://"
  );

export const homeHeroSchema = z.object({
  headline: z.string().trim().min(5, "Headline minimal 5 karakter").max(160),
  subheadline: z
    .string()
    .trim()
    .min(10, "Subheadline minimal 10 karakter")
    .max(400),
  primary_cta_label: z.string().trim().max(60).optional().default(""),
  secondary_cta_label: z.string().trim().max(60).optional().default(""),
  image_path: z.string().trim().max(300).optional().default(""),
});

export const announcementBarSchema = z
  .object({
    enabled: z.boolean(),
    text: z.string().trim().max(200),
    link: safeRelativeOrHttpUrl.optional().default(""),
    starts_at: z.string().trim().nullable().optional(),
    ends_at: z.string().trim().nullable().optional(),
  })
  .refine((d) => !d.enabled || d.text.trim().length >= 3, {
    message: "Teks banner pengumuman aktif minimal 3 karakter",
    path: ["text"],
  });

export const faqFormSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  groupKey: z.enum(FAQ_GROUPS),
  locale: z.enum(CONTENT_LOCALES),
  question: z.string().trim().min(5, "Pertanyaan minimal 5 karakter").max(240),
  answer: z.string().trim().min(5, "Jawaban minimal 5 karakter").max(2000),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const clientLogoFormSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2, "Nama klien minimal 2 karakter").max(100),
  logoPath: z.string().trim().min(3, "Path logo wajib diisi").max(300),
  url: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => v === "" || /^https?:\/\//i.test(v),
      "URL situs klien harus diawali http:// atau https://"
    )
    .optional()
    .default(""),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const testimonialFormSchema = z
  .object({
    id: z.string().uuid().nullable().optional(),
    locale: z.enum(CONTENT_LOCALES),
    quote: z.string().trim().min(10, "Kutipan minimal 10 karakter").max(600),
    authorName: z.string().trim().min(2, "Nama pemberi testimoni wajib diisi").max(100),
    authorRole: z.string().trim().max(100).optional().default(""),
    company: z.string().trim().max(120).optional().default(""),
    sortOrder: z.number().int().min(0).max(999).default(0),
    isActive: z.boolean().default(false),
    consentConfirmed: z.boolean().default(false),
  })
  .refine((d) => !d.isActive || d.consentConfirmed === true, {
    message:
      "Persetujuan publikasi (consent_confirmed) wajib dicentang agar testimoni bisa diaktifkan.",
    path: ["consentConfirmed"],
  });

export const productFeaturedSchema = z.object({
  productId: z.string().uuid(),
  isFeatured: z.boolean(),
  featuredOrder: z.number().int().min(0).max(999).nullable(),
});

const ALLOWED_SITE_ASSET_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const ALLOWED_SITE_ASSET_EXTS = new Set(["png", "jpg", "jpeg", "webp"]);
export const MAX_SITE_ASSET_BYTES = 2 * 1024 * 1024; // 2 MB

/** Validasi file unggah site-assets: hanya PNG/JPG/WebP, SVG dilarang, maks 2 MB. */
export function validateSiteAssetFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "svg" || file.type === "image/svg+xml") {
    return { ok: false, error: "File SVG tidak diizinkan demi keamanan." };
  }
  if (!ALLOWED_SITE_ASSET_EXTS.has(ext) || !ALLOWED_SITE_ASSET_MIMES.has(file.type)) {
    return { ok: false, error: "Format gambar harus PNG, JPG, atau WebP." };
  }
  if (file.size <= 0 || file.size > MAX_SITE_ASSET_BYTES) {
    return { ok: false, error: "Ukuran gambar maksimal 2 MB." };
  }
  return { ok: true, ext: ext === "jpeg" ? "jpg" : ext };
}

/** Sanitasi teks polos untuk FAQ/konten (membuang tag HTML & karakter kontrol). */
export function sanitizePlainContentText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}
