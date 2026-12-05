import { z } from "zod";

export const MAX_RFQ_ITEMS = 30;
export const MAX_RFQ_QTY = 1000;
export const MAX_RFQ_DURATION_DAYS = 1095;
export const MAX_RFQ_FILES = 3;
export const MAX_RFQ_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_RFQ_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isNotPastDate(isoDate: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  return isoDate >= getTodayIsoDate(now);
}

export const rfqItemSchema = z.object({
  productId: z.string().uuid("Produk tidak valid."),
  quantity: z
    .number()
    .int("Jumlah unit harus berupa bilangan bulat.")
    .min(1, "Jumlah minimal 1 unit.")
    .max(MAX_RFQ_QTY, `Jumlah maksimal ${MAX_RFQ_QTY} unit per produk.`),
});

export const rfqStep1Schema = z.object({
  items: z
    .array(rfqItemSchema)
    .min(1, "Pilih minimal 1 unit perangkat sewa.")
    .max(MAX_RFQ_ITEMS, `Maksimal ${MAX_RFQ_ITEMS} jenis unit per penawaran.`)
    .refine(
      (items) => new Set(items.map((i) => i.productId)).size === items.length,
      "Produk yang sama tidak boleh diduplikasi."
    ),
});

export const rfqStep2Schema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai tidak valid.")
    .refine((val) => isNotPastDate(val), "Tanggal mulai tidak boleh di masa lalu."),
  durationDays: z
    .number()
    .int("Durasi harus berupa bilangan bulat.")
    .min(1, "Durasi minimal 1 hari.")
    .max(
      MAX_RFQ_DURATION_DAYS,
      `Durasi maksimal ${MAX_RFQ_DURATION_DAYS} hari (3 tahun).`
    ),
  city: z
    .string()
    .trim()
    .min(2, "Kota pengantaran wajib diisi.")
    .max(100, "Nama kota maksimal 100 karakter."),
  isOutsideJabodetabek: z.boolean().default(false),
  deliveryAddress: z
    .string()
    .trim()
    .min(10, "Alamat pengantaran minimal 10 karakter.")
    .max(500, "Alamat pengantaran maksimal 500 karakter."),
  notes: z
    .string()
    .trim()
    .max(2000, "Catatan maksimal 2000 karakter.")
    .optional()
    .or(z.literal("")),
});

export const rfqStep3Schema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Nama perusahaan minimal 2 karakter.")
    .max(150, "Nama perusahaan maksimal 150 karakter."),
  contactName: z
    .string()
    .trim()
    .min(2, "Nama kontak PIC minimal 2 karakter.")
    .max(120, "Nama kontak maksimal 120 karakter."),
  contactEmail: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .max(150, "Email maksimal 150 karakter."),
  contactPhone: z
    .string()
    .trim()
    .min(8, "Nomor telepon minimal 8 digit.")
    .max(30, "Nomor telepon maksimal 30 karakter."),
  contactRole: z
    .string()
    .trim()
    .max(100, "Jabatan maksimal 100 karakter.")
    .optional()
    .or(z.literal("")),
  companyNpwp: z
    .string()
    .trim()
    .max(30, "NPWP maksimal 30 karakter.")
    .optional()
    .or(z.literal("")),
});

export const rfqSubmitSchema = rfqStep1Schema
  .merge(rfqStep2Schema)
  .merge(rfqStep3Schema)
  .extend({
    consentAccepted: z.literal(true, {
      errorMap: () => ({
        message: "Anda wajib menyetujui pemrosesan data untuk mengirim penawaran.",
      }),
    }),
  });

export type RfqSubmitInput = z.infer<typeof rfqSubmitSchema>;

export type FileValidationResult =
  | { valid: true; extension: string }
  | { valid: false; message: string };

export function validateRfqFile(file: {
  name: string;
  size: number;
  type: string;
}): FileValidationResult {
  if (file.size <= 0) {
    return { valid: false, message: `File "${file.name}" kosong.` };
  }

  if (file.size > MAX_RFQ_FILE_BYTES) {
    return {
      valid: false,
      message: `Ukuran file "${file.name}" melebihi batas 5 MB.`,
    };
  }

  const allowedExts = ALLOWED_RFQ_MIME_EXTENSIONS[file.type];
  if (!allowedExts) {
    return {
      valid: false,
      message: `Format file "${file.name}" tidak didukung. Gunakan PDF, JPG, atau PNG.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const matchedExt = allowedExts.find((ext) => lowerName.endsWith(ext));
  if (!matchedExt) {
    return {
      valid: false,
      message: `Ekstensi file "${file.name}" tidak sesuai dengan tipe dokumen.`,
    };
  }

  return { valid: true, extension: matchedExt };
}

export function validateRfqFileList(
  files: Array<{ name: string; size: number; type: string }>
): { valid: true } | { valid: false; message: string } {
  if (files.length > MAX_RFQ_FILES) {
    return {
      valid: false,
      message: `Maksimal ${MAX_RFQ_FILES} dokumen lampiran.`,
    };
  }

  for (const file of files) {
    const check = validateRfqFile(file);
    if (!check.valid) return check;
  }

  return { valid: true };
}
