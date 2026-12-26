import { z } from "zod";
import { operatingHoursSchema } from "@/lib/operating-hours-schema";
import { whatsappContactsSchema } from "@/lib/whatsapp-schema";
import type {
  AppSettingKey,
  DeliveryScheduleSetting,
  OrderStatusValue,
  RfqStatusValue,
} from "./types";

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
  nameEn: z
    .string()
    .trim()
    .max(100, "Nama kategori (EN) maksimal 100 karakter.")
    .optional()
    .or(z.literal("")),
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
  "type",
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
    nameEn: z
      .string()
      .trim()
      .max(180, "Nama produk (EN) maksimal 180 karakter.")
      .optional()
      .or(z.literal("")),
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
    descriptionEn: z
      .string()
      .trim()
      .max(5000, "Deskripsi produk (EN) maksimal 5000 karakter.")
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
  operatingHours: z.string().trim().min(3).max(120).optional(),
  operating_hours: operatingHoursSchema.optional(),
  officeLatitude: z.number().min(-90).max(90).nullable().optional(),
  officeLongitude: z.number().min(-180).max(180).nullable().optional(),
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
  "delivery_schedule",
  "rfq_quote_validity_days",
  "commerce_settings",
  "whatsapp_contacts",
] as const;

export const deliveryScheduleSettingSchema = z.object({
  service_days: z
    .array(z.number().int().min(1).max(7))
    .min(1, "Pilih minimal 1 hari layanan."),
  windows: z
    .array(
      z.object({
        key: z
          .string()
          .trim()
          .regex(/^[a-z0-9_]{2,24}$/, "Kunci jendela waktu harus huruf kecil/angka."),
        label: z.string().trim().min(3).max(80),
        start: z.string().trim().regex(/^\d{2}:\d{2}$/, "Format jam HH:MM"),
        end: z.string().trim().regex(/^\d{2}:\d{2}$/, "Format jam HH:MM"),
      })
    )
    .min(1, "Minimal 1 jendela waktu pengantaran."),
  max_advance_days: z.number().int().min(1).max(90),
  holidays: z.array(
    z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD")
  ),
});

export const commerceSettingsSchema = z.object({
  bank_accounts: z.array(
    z.object({
      bank: z.string().trim().min(2).max(60),
      number: z.string().trim().min(4).max(40),
      holder: z.string().trim().min(2).max(120),
      is_active: z.boolean(),
    })
  ),
  invoice_seller: z
    .object({
      legalName: z.string().trim().max(160).optional(),
      npwp: z.string().trim().max(40).nullable().optional(),
      address: z.string().trim().max(250).optional(),
      email: z.string().trim().max(160).optional(),
      phone: z.string().trim().max(40).optional(),
    })
    .default({}),
  prices_include_tax: z.boolean().nullable(),
  return_policy_summary: z.string().trim().max(1000).default(""),
});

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
  if (key === "whatsapp_contacts") {
    const res = whatsappContactsSchema.safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error:
            res.error.issues[0]?.message ??
            "Daftar kontak WhatsApp tidak valid (maksimal 5 kontak).",
        };
  }
  if (key === "whatsapp_mode") {
    const res = z.enum(["chooser", "first", "round_robin"]).safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error: "Mode WhatsApp harus chooser, first, atau round_robin.",
        };
  }
  if (key === "low_stock_threshold") {
    const res = z.number().int().min(0).max(1000).safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : { ok: false, error: "Ambang stok rendah harus antara 0 hingga 1000." };
  }
  if (key === "rfq_quote_validity_days") {
    const res = z.number().int().min(1).max(90).safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : { ok: false, error: "Masa berlaku penawaran harus 1–90 hari." };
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
  if (key === "delivery_schedule") {
    const res = deliveryScheduleSettingSchema.safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error:
            res.error.issues[0]?.message ?? "Konfigurasi jadwal layanan tidak valid.",
        };
  }
  if (key === "commerce_settings") {
    const res = commerceSettingsSchema.safeParse(value);
    return res.success
      ? { ok: true, data: res.data }
      : {
          ok: false,
          error:
            res.error.issues[0]?.message ?? "Pengaturan pembayaran & invoice tidak valid.",
        };
  }
  return { ok: false, error: `Kunci pengaturan "${key}" tidak dikenali.` };
}

// =============================================================================
// Fase 9B: Matriks Transisi, Kalkulasi Penawaran, Jadwal & Zona Pengantaran
// =============================================================================

const ADMIN_RFQ_TRANSITIONS: Record<RfqStatusValue, RfqStatusValue[]> = {
  draft: [],
  submitted: ["rejected", "cancelled"],
  quoted: ["negotiating", "cancelled", "expired"],
  negotiating: ["rejected", "cancelled"],
  accepted: [],
  rejected: [],
  cancelled: [],
  expired: [],
};

export function getAllowedAdminRfqTransitions(
  from: RfqStatusValue
): RfqStatusValue[] {
  return ADMIN_RFQ_TRANSITIONS[from] ?? [];
}

export function canTransitionRfq(
  from: RfqStatusValue,
  to: RfqStatusValue
): boolean {
  if (to === "quoted") {
    return from === "submitted" || from === "negotiating";
  }
  return getAllowedAdminRfqTransitions(from).includes(to);
}

const ADMIN_ORDER_TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> = {
  pending: [],
  paid: [],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

export function getAllowedAdminOrderTransitions(
  from: OrderStatusValue
): OrderStatusValue[] {
  return ADMIN_ORDER_TRANSITIONS[from] ?? [];
}

export function canTransitionOrder(
  from: OrderStatusValue,
  to: OrderStatusValue
): boolean {
  return getAllowedAdminOrderTransitions(from).includes(to);
}

export type QuoteLineInput = {
  unitPricePerDay: number;
  quantity: number;
};

export type QuoteAdjustmentInput = {
  reason: string;
  amount: number;
};

export function calculateQuoteTotals(
  items: QuoteLineInput[],
  durationDays: number,
  adjustments: QuoteAdjustmentInput[] = []
): {
  ok: true;
  itemsSubtotal: number;
  adjustmentsTotal: number;
  quotedTotal: number;
} | {
  ok: false;
  error: string;
} {
  if (items.length === 0) {
    return { ok: false, error: "Minimal 1 item wajib ada pada penawaran." };
  }
  if (!Number.isInteger(durationDays) || durationDays < 1) {
    return { ok: false, error: "Durasi sewa tidak valid." };
  }

  let itemsSubtotal = 0;
  for (const item of items) {
    if (!Number.isFinite(item.unitPricePerDay) || item.unitPricePerDay <= 0) {
      return {
        ok: false,
        error: "Setiap item harus memiliki harga sewa/hari > 0.",
      };
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      return { ok: false, error: "Jumlah unit item tidak valid." };
    }
    itemsSubtotal += Math.round(item.unitPricePerDay * item.quantity * durationDays);
  }

  if (adjustments.length > 10) {
    return { ok: false, error: "Maksimal 10 baris penyesuaian." };
  }

  let adjustmentsTotal = 0;
  for (const adj of adjustments) {
    const reason = adj.reason.trim();
    if (reason.length < 3 || reason.length > 200) {
      return {
        ok: false,
        error: "Setiap penyesuaian wajib memiliki alasan 3–200 karakter.",
      };
    }
    const rounded = Math.round(adj.amount);
    if (!Number.isFinite(rounded) || rounded === 0) {
      return { ok: false, error: "Nominal penyesuaian tidak boleh 0." };
    }
    adjustmentsTotal += rounded;
  }

  if (Math.abs(adjustmentsTotal) > itemsSubtotal) {
    return {
      ok: false,
      error: "Total penyesuaian tidak boleh melebihi subtotal item.",
    };
  }

  const quotedTotal = itemsSubtotal + adjustmentsTotal;
  if (quotedTotal <= 0) {
    return { ok: false, error: "Total penawaran akhir harus lebih besar dari 0." };
  }

  return { ok: true, itemsSubtotal, adjustmentsTotal, quotedTotal };
}

export function getIsoDowFromYmd(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const jsDay = dt.getUTCDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
}

export function validateDeliveryDateAgainstSchedule(
  dateStr: string,
  schedule: DeliveryScheduleSetting,
  todayYmd: string,
  minDaysOffset = 0
): { ok: true } | { ok: false; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { ok: false, error: "Format tanggal harus YYYY-MM-DD." };
  }

  const targetMs = Date.parse(`${dateStr}T00:00:00Z`);
  const todayMs = Date.parse(`${todayYmd}T00:00:00Z`);
  const diffDays = Math.round((targetMs - todayMs) / 86_400_000);

  if (diffDays < minDaysOffset) {
    return {
      ok: false,
      error:
        minDaysOffset === 0
          ? "Tanggal pengantaran tidak boleh di masa lalu."
          : `Tanggal minimal H+${minDaysOffset} dari hari ini.`,
    };
  }
  if (diffDays > schedule.max_advance_days) {
    return {
      ok: false,
      error: `Tanggal maksimal ${schedule.max_advance_days} hari ke depan.`,
    };
  }

  const isoDow = getIsoDowFromYmd(dateStr);
  if (!schedule.service_days.includes(isoDow)) {
    return {
      ok: false,
      error: "Pengantaran tidak beroperasi pada hari tersebut sesuai jadwal layanan.",
    };
  }

  if (schedule.holidays.includes(dateStr)) {
    return {
      ok: false,
      error: `Tanggal ${dateStr} merupakan hari libur layanan pengantaran.`,
    };
  }

  return { ok: true };
}

export const deliveryZoneFormSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    city: z.string().trim().min(2, "Kota minimal 2 karakter.").max(80),
    district: z.string().trim().min(2, "Kecamatan minimal 2 karakter.").max(80),
    province: z.string().trim().min(2, "Provinsi minimal 2 karakter.").max(80),
    displayLabel: z.string().trim().max(120).optional().nullable(),
    baseFee: z.number().min(0, "Ongkos kirim tidak boleh negatif."),
    perKmFee: z.number().min(0, "Biaya per km tidak boleh negatif.").default(0),
    etaDaysMin: z.number().int().min(1).max(30),
    etaDaysMax: z.number().int().min(1).max(30),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    isActive: z.boolean().default(true),
    feeConfirmed: z.boolean().optional().default(false),
  })
  .superRefine((d, ctx) => {
    if (d.etaDaysMax < d.etaDaysMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["etaDaysMax"],
        message: "ETA maksimum harus >= ETA minimum.",
      });
    }
    const hasLat = d.latitude !== null && d.latitude !== undefined;
    const hasLng = d.longitude !== null && d.longitude !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["latitude"],
        message: "Latitude dan longitude harus diisi berpasangan.",
      });
    }
  });

export type DeliveryZoneFormInput = z.infer<typeof deliveryZoneFormSchema>;
