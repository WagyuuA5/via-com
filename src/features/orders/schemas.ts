import { z } from "zod";

export const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_PROOF_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/pdf": [".pdf"],
};

export const addressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Label alamat minimal 2 karakter (mis. Kantor, Rumah).")
    .max(50, "Label alamat maksimal 50 karakter."),
  recipient: z
    .string()
    .trim()
    .min(2, "Nama penerima minimal 2 karakter.")
    .max(120, "Nama penerima maksimal 120 karakter."),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor telepon minimal 8 digit.")
    .max(30, "Nomor telepon maksimal 30 karakter."),
  street: z
    .string()
    .trim()
    .min(10, "Alamat jalan minimal 10 karakter.")
    .max(300, "Alamat jalan maksimal 300 karakter."),
  city: z.string().trim().min(2, "Kota wajib dipilih.").max(100),
  district: z.string().trim().min(2, "Kecamatan wajib dipilih.").max(100),
  province: z.string().trim().min(2, "Provinsi wajib diisi.").max(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Kode pos harus 5 digit angka."),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
  isDefault: z.boolean().optional().default(false),
}).refine(
  (data) =>
    (data.latitude == null && data.longitude == null) ||
    (data.latitude != null && data.longitude != null),
  {
    message: "Koordinat pin peta harus lengkap (latitude dan longitude).",
    path: ["latitude"],
  }
);

export type AddressInput = z.infer<typeof addressSchema>;

export const checkoutItemSchema = z.object({
  product_id: z.string().uuid("Produk tidak valid."),
  qty: z.number().int().min(1).max(10),
});

export const checkoutSubmitSchema = z.object({
  addressId: z.string().uuid("Pilih alamat pengiriman terlebih dahulu."),
  items: z
    .array(checkoutItemSchema)
    .min(1, "Keranjang belanja kosong.")
    .refine(
      (items) => items.reduce((sum, i) => sum + i.qty, 0) <= 20,
      "Maksimal 20 total unit per pesanan."
    ),
  note: z
    .string()
    .trim()
    .max(1000, "Catatan pesanan maksimal 1000 karakter.")
    .optional()
    .or(z.literal("")),
  consentAccepted: z.literal(true, {
    message: "Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.",
  }),
});

export type CheckoutSubmitInput = z.infer<typeof checkoutSubmitSchema>;

export type ProofFileValidation =
  | { valid: true; extension: string }
  | { valid: false; message: string };

export function validatePaymentProofFile(file: {
  name: string;
  size: number;
  type: string;
}): ProofFileValidation {
  if (file.size <= 0) {
    return { valid: false, message: "File bukti transfer kosong." };
  }
  if (file.size > MAX_PROOF_FILE_BYTES) {
    return {
      valid: false,
      message: "Ukuran file melebihi batas maksimal 5 MB.",
    };
  }
  const allowedExts = ALLOWED_PROOF_MIME_EXTENSIONS[file.type];
  if (!allowedExts) {
    return {
      valid: false,
      message: "Format file tidak didukung. Gunakan JPG, PNG, atau PDF.",
    };
  }
  const lower = file.name.toLowerCase();
  const matchedExt = allowedExts.find((ext) => lower.endsWith(ext));
  if (!matchedExt) {
    return {
      valid: false,
      message: "Ekstensi file tidak cocok dengan tipe MIME.",
    };
  }
  return { valid: true, extension: matchedExt };
}
