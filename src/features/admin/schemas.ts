import { z } from "zod";
import type { AppSettingKey } from "./types";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const categoryFormSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter.")
    .max(100, "Nama kategori maksimal 100 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(SLUG_REGEX, "Slug hanya boleh huruf kecil, angka, dan tanda hubung.")
    .max(120, "Slug maksimal 120 karakter."),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export type CategoryFormInput = z.infer<typeof categoryFormSchema>;

export const SUGGESTED_SPEC_KEYS = [
  "cpu",
  "ram",
  "storage",
  "display",
  "os",
  "weight",
] as const;

export const productSpecItemSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Kunci spesifikasi wajib diisi.")
    .max(40, "Kunci spesifikasi maksimal 40 karakter."),
  value: z
    .string()
    .trim()
    .min(1, "Nilai spesifikasi wajib diisi.")
    .max(160, "Nilai spesifikasi maksimal 160 karakter."),
});

export const productFormSchema = z
  .object({
    id: z.string().uuid().nullable().optional(),
    name: z
      .string()
      .trim()
      .min(2, "Nama produk minimal 2 karakter.")
      .max(180, "Nama produk maksimal 180 karakter."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Slug minimal 2 karakter.")
      .max(160, "Slug maksimal 160 karakter.")
      .regex(SLUG_REGEX, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
    brand: z
      .string()
      .trim()
      .min(2, "Merek minimal 2 karakter.")
      .max(100, "Merek maksimal 100 karakter."),
    categoryId: z.string().uuid().nullable().optional(),
    description: z
      .string()
      .trim()
      .max(4000, "Deskripsi maksimal 4000 karakter.")
      .optional()
      .or(z.literal("")),
    specs: z
      .array(productSpecItemSchema)
      .max(20, "Maksimal 20 baris spesifikasi."),
    images: z.array(z.string().min(1)).max(8, "Maksimal 8 gambar per produk."),
    isForSale: z.boolean(),
    salePrice: z.number().nullable().optional(),
    stockSale: z.number().int().min(0, "Stok jual tidak boleh negatif."),
    isForRent: z.boolean(),
    pricePerDay: z.number().min(0, "Harga harian tidak boleh negatif."),
    pricePerMonth: z.number().min(0, "Harga bulanan tidak boleh negatif."),
    minQty: z.number().int().min(1, "Minimal unit sewa >= 1."),
    minDurationDays: z.number().int().min(1, "Minimal durasi sewa >= 1 hari."),
    stockTotal: z.number().int().min(0, "Stok total tidak boleh negatif."),
    stockAvailable: z
      .number()
      .int()
      .min(0, "Stok tersedia tidak boleh negatif."),
    isActive: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (!val.isForSale && !val.isForRent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["isForSale"],
        message: "Pilih minimal satu mode: Jual atau Sewa.",
      });
    }
    if (val.isForSale && (val.salePrice == null || val.salePrice <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["salePrice"],
        message: "Harga jual wajib lebih besar dari 0.",
      });
    }
    if (val.isForRent && val.stockAvailable > val.stockTotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["stockAvailable"],
        message: "Stok tersedia tidak boleh melebihi stok total.",
      });
    }
  });

export type ProductFormInput = z.infer<typeof productFormSchema>;

export const stockAdjustSchema = z.object({
  productId: z.string().uuid("Produk tidak valid."),
  kind: z.enum(["sale", "rental"]),
  delta: z
    .number()
    .int("Perubahan stok harus bilangan bulat.")
    .refine((n) => n !== 0, "Perubahan stok tidak boleh nol."),
  reason: z
    .string()
    .trim()
    .min(3, "Alasan penyesuaian minimal 3 karakter.")
    .max(300, "Alasan penyesuaian maksimal 300 karakter."),
});

export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PRODUCT_IMAGE_MIMES: Record<string, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export function validateProductImageFile(file: {
  name: string;
  size: number;
  type: string;
}): { valid: true; extension: string } | { valid: false; message: string } {
  if (file.size <= 0) return { valid: false, message: "File gambar kosong." };
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return { valid: false, message: "Ukuran gambar maksimal 5 MB." };
  }
  const exts = ALLOWED_PRODUCT_IMAGE_MIMES[file.type];
  if (!exts) {
    return {
      valid: false,
      message: "Format gambar harus JPG, PNG, atau WEBP.",
    };
  }
  const lower = file.name.toLowerCase();
  const matched = exts.find((e) => lower.endsWith(e));
  if (!matched) {
    return {
      valid: false,
      message: "Ekstensi file tidak cocok dengan tipe gambar.",
    };
  }
  return { valid: true, extension: matched };
}

// Skema Pengaturan Situs (whitelist per kunci)
export const companyProfileSettingSchema = z.object({
  companyLegalName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(160),
  phoneDisplay: z.string().trim().min(5).max(40),
  officeAddress: z.string().trim().min(5).max(250),
  operatingHours: z.string().trim().min(3).max(120),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^\d{8,16}$/, "Nomor WhatsApp harus 8–16 digit angka (mis. 628...).")
    .optional()
    .or(z.literal("")),
});

export const trustMetricsSettingSchema = z.object({
  slaResponse: z.string().trim().min(1).max(40),
  unitCapacity: z.string().trim().min(1).max(40),
  minRental: z.string().trim().min(1).max(40),
});

export const ALLOWED_SETTING_KEYS: readonly AppSettingKey[] = [
  "admin_mfa_required",
  "low_stock_threshold",
  "company_profile",
  "trust_metrics",
] as const;

export function validateSettingValueByKey(
  key: string,
  value: unknown
): { ok: true; data: unknown } | { ok: false; error: string } {
  if (key === "admin_mfa_required") {
    const res = z.boolean().safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : { ok: false, error: "Nilai wajib boolean (true/false)." };
  }
  if (key === "low_stock_threshold") {
    const res = z.number().int().min(0).max(1000).safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : { ok: false, error: "Ambang stok rendah harus antara 0 hingga 1000." };
  }
  if (key === "company_profile") {
    const res = companyProfileSettingSchema.safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error:
            res.error.issues[0]?.message ?? "Isian profil perusahaan tidak valid.",
        };
  }
  if (key === "trust_metrics") {
    const res = trustMetricsSettingSchema.safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error:
            res.error.issues[0]?.message ?? "Isian metrik kepercayaan tidak valid.",
        };
  }
  return { ok: false, error: `Kunci pengaturan "${key}" tidak dikenali.` };
}
