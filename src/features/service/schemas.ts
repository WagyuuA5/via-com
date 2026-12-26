import { z } from "zod";
import { validateDeliveryPreferenceDate } from "@/features/delivery/schemas";
import { SERIAL_NUMBER_REGEX } from "@/features/warranty/schemas";
import type { ServiceIssueCategory, TicketStatus } from "./types";

export const MAX_SERVICE_PHOTOS = 4;
export const MAX_SERVICE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_SERVICE_PHOTO_MIMES: Record<string, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export const DEVICE_TYPES = [
  { id: "Laptop", label: "Laptop" },
  { id: "Desktop / PC", label: "Desktop / PC" },
  { id: "Monitor", label: "Monitor" },
  { id: "Lainnya", label: "Lainnya" },
] as const;

export const SERVICE_ISSUE_CATEGORIES: readonly ServiceIssueCategory[] = [
  "tidak_menyala",
  "layar",
  "baterai_pengisian",
  "kinerja_lambat",
  "keyboard_touchpad",
  "jaringan",
  "kerusakan_fisik",
  "lainnya",
] as const;

export const createTicketSchema = z
  .object({
    ticketType: z.enum(["service", "warranty_claim"]),
    warrantyId: z.string().uuid().nullable().optional(),
    rfqId: z.string().uuid().nullable().optional(),
    deviceType: z
      .string()
      .trim()
      .min(2, "Pilih jenis perangkat.")
      .max(60, "Jenis perangkat maksimal 60 karakter."),
    brand: z
      .string()
      .trim()
      .min(2, "Merek perangkat minimal 2 karakter.")
      .max(80, "Merek perangkat maksimal 80 karakter."),
    model: z
      .string()
      .trim()
      .max(120, "Model perangkat maksimal 120 karakter.")
      .optional()
      .or(z.literal("")),
    serialNumber: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine(
        (v) => !v || SERIAL_NUMBER_REGEX.test(v.toUpperCase()),
        "Nomor seri hanya boleh huruf, angka, dan tanda hubung (5–40 karakter)."
      ),
    category: z.enum([
      "tidak_menyala",
      "layar",
      "baterai_pengisian",
      "kinerja_lambat",
      "keyboard_touchpad",
      "jaringan",
      "kerusakan_fisik",
      "lainnya",
    ]),
    issueDescription: z
      .string()
      .trim()
      .min(20, "Deskripsi kendala minimal 20 karakter.")
      .max(2000, "Deskripsi kendala maksimal 2000 karakter."),
    contactName: z
      .string()
      .trim()
      .min(2, "Nama kontak minimal 2 karakter.")
      .max(120, "Nama kontak maksimal 120 karakter."),
    contactPhone: z
      .string()
      .trim()
      .min(8, "Nomor telepon minimal 8 karakter.")
      .max(30, "Nomor telepon maksimal 30 karakter."),
    pickupMethod: z.enum(["antar_sendiri", "jemput"]),
    addressId: z.string().uuid().nullable().optional(),
    preferredDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
      .optional()
      .or(z.literal("")),
    consentAccepted: z.literal(true, {
      message: "Anda wajib menyetujui pemrosesan data tiket servis.",
    }),
  })
  .superRefine((val, ctx) => {
    if (val.ticketType === "warranty_claim" && !val.warrantyId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["warrantyId"],
        message: "Pilih garansi aktif untuk mengajukan klaim garansi.",
      });
    }
    if (val.pickupMethod === "jemput" && !val.addressId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addressId"],
        message: "Pilih alamat penjemputan di wilayah Jabodetabek.",
      });
    }
    if (val.preferredDate) {
      const check = validateDeliveryPreferenceDate(val.preferredDate, 1);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["preferredDate"],
          message: check.reason,
        });
      }
    }
  });

export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const ticketNoteSchema = z.object({
  ticketId: z.string().uuid("ID tiket tidak valid."),
  note: z
    .string()
    .trim()
    .min(1, "Catatan tidak boleh kosong.")
    .max(1000, "Catatan maksimal 1000 karakter."),
});

export type PhotoValidationResult =
  | { valid: true; extension: string }
  | { valid: false; message: string };

export function validateServicePhotoFile(file: {
  name: string;
  size: number;
  type: string;
}): PhotoValidationResult {
  if (file.size <= 0) {
    return { valid: false, message: "File foto kosong." };
  }
  if (file.size > MAX_SERVICE_PHOTO_BYTES) {
    return { valid: false, message: "Ukuran foto maksimal 5 MB per file." };
  }
  const allowedExts = ALLOWED_SERVICE_PHOTO_MIMES[file.type];
  if (!allowedExts) {
    return {
      valid: false,
      message: "Format foto tidak didukung. Gunakan JPG, PNG, atau WEBP.",
    };
  }
  const lower = file.name.toLowerCase();
  const matchedExt = allowedExts.find((ext) => lower.endsWith(ext));
  if (!matchedExt) {
    return {
      valid: false,
      message: "Ekstensi file foto tidak cocok dengan tipe MIME.",
    };
  }
  return { valid: true, extension: matchedExt };
}

export type TicketStatusMeta = {
  labelId: string;
  variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline";
};

export function getTicketStatusMeta(status: TicketStatus): TicketStatusMeta {
  switch (status) {
    case "open":
      return { labelId: "Menunggu", variant: "secondary" };
    case "diagnosing":
      return { labelId: "Diagnosis", variant: "default" };
    case "waiting_parts":
      return { labelId: "Menunggu Suku Cadang", variant: "warning" };
    case "repairing":
      return { labelId: "Dalam Perbaikan", variant: "default" };
    case "done":
      return { labelId: "Selesai", variant: "success" };
    case "closed":
      return { labelId: "Ditutup", variant: "outline" };
    case "cancelled":
      return { labelId: "Dibatalkan", variant: "destructive" };
  }
}

export const SERVICE_DRAFT_STORAGE_KEY = "vcom_service_ticket_draft_v1";

export type ServiceWizardDraft = {
  ticketType: "service" | "warranty_claim";
  relationMode: "none" | "warranty" | "rfq";
  warrantyId: string;
  rfqId: string;
  deviceType: string;
  brand: string;
  model: string;
  serialNumber: string;
  category: ServiceIssueCategory;
  issueDescription: string;
  contactName: string;
  contactPhone: string;
  pickupMethod: "antar_sendiri" | "jemput";
  addressId: string;
  preferredDate: string;
};

export function readServiceDraft(): Partial<ServiceWizardDraft> | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(SERVICE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Partial<ServiceWizardDraft>;
  } catch {
    return null;
  }
}

export function writeServiceDraft(draft: ServiceWizardDraft): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      SERVICE_DRAFT_STORAGE_KEY,
      JSON.stringify(draft)
    );
  } catch {
    // Abaikan bila localStorage penuh atau diblokir
  }
}

export function clearServiceDraft(): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(SERVICE_DRAFT_STORAGE_KEY);
  } catch {
    // Abaikan
  }
}
