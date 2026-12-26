import { z } from "zod";
import { getJakartaTodayIso } from "@/features/delivery/schemas";

export const SERIAL_NUMBER_REGEX = /^[A-Z0-9-]{5,40}$/;

export function normalizeSerialNumber(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidSerialFormat(raw: string): boolean {
  return SERIAL_NUMBER_REGEX.test(normalizeSerialNumber(raw));
}

export const warrantyLookupSchema = z.object({
  serialNumber: z.string().trim().min(1, "Masukkan nomor seri perangkat.").max(60),
  // Honeypot field — harus selalu kosong pada pengguna manusia
  website: z.string().max(200).optional().default(""),
});

export const linkWarrantySchema = z.object({
  serialNumber: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => SERIAL_NUMBER_REGEX.test(v),
      "Format nomor seri hanya boleh huruf, angka, dan tanda hubung (5–40 karakter)."
    ),
  orderNumber: z
    .string()
    .trim()
    .min(5, "Masukkan nomor pesanan yang valid.")
    .max(40, "Nomor pesanan terlalu panjang.")
    .transform((v) => v.toUpperCase()),
});

/**
 * Menentukan apakah garansi masih aktif berdasarkan status & tanggal akhir (waktu Asia/Jakarta).
 */
export function evaluateWarrantyIsActive(
  status: string,
  endDate: string,
  now: Date = new Date()
): boolean {
  if (status !== "active") return false;
  const today = getJakartaTodayIso(now);
  return endDate >= today;
}

export function formatWarrantyDateId(isoDate: string): string {
  const [y = 2026, m = 1, d = 1] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}
