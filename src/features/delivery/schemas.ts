import { z } from "zod";
import { SITE_CONFIG } from "@/lib/site-config";

/**
 * Bounding box kasar Jabodetabek untuk peringatan pin visual saja.
 * Cocok dengan trigger DB `compute_address_pin_outside_flag()`.
 */
export const JABODETABEK_ROUGH_BOUNDS = {
  minLat: -6.9,
  maxLat: -5.9,
  minLng: 106.3,
  maxLng: 107.4,
} as const;

export function isInsideRoughJabodetabek(lat: number, lng: number): boolean {
  return (
    lat >= JABODETABEK_ROUGH_BOUNDS.minLat &&
    lat <= JABODETABEK_ROUGH_BOUNDS.maxLat &&
    lng >= JABODETABEK_ROUGH_BOUNDS.minLng &&
    lng <= JABODETABEK_ROUGH_BOUNDS.maxLng
  );
}

export const coordinatesSchema = z.object({
  latitude: z
    .number()
    .finite()
    .min(-90, "Latitude tidak valid.")
    .max(90, "Latitude tidak valid."),
  longitude: z
    .number()
    .finite()
    .min(-180, "Longitude tidak valid.")
    .max(180, "Longitude tidak valid."),
});

export const deliveryWindowSchema = z.enum(["pagi", "siang", "sore"], {
  message: "Pilih rentang waktu pengantaran: Pagi, Siang, atau Sore.",
});

export const deliveryPreferenceSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  window: deliveryWindowSchema,
});

/**
 * Menghitung tanggal hari ini (YYYY-MM-DD) dalam zona waktu Asia/Jakarta.
 */
export function getJakartaTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y = 2026, m = 1, d = 1] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getDayOfWeekUtc(isoDate: string): number {
  const [y = 2026, m = 1, d = 1] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function validateDeliveryPreferenceDate(
  isoDate: string,
  etaDaysMin: number = 1,
  now: Date = new Date()
): { valid: true } | { valid: false; reason: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { valid: false, reason: "Format tanggal tidak valid." };
  }

  const today = getJakartaTodayIso(now);
  const minDate = addDaysIso(today, Math.max(1, etaDaysMin));
  const maxDate = addDaysIso(today, 30);

  if (isoDate < minDate) {
    return {
      valid: false,
      reason: `Tanggal preferensi minimal ${minDate} (H+${Math.max(1, etaDaysMin)} dari hari ini).`,
    };
  }

  if (isoDate > maxDate) {
    return {
      valid: false,
      reason: `Tanggal preferensi maksimal 30 hari ke depan (hingga ${maxDate}).`,
    };
  }

  const dow = getDayOfWeekUtc(isoDate);
  if (SITE_CONFIG.deliveryClosedDays.includes(dow)) {
    return {
      valid: false,
      reason:
        "Pengantaran tidak beroperasi pada hari Minggu. Silakan pilih Senin–Sabtu.",
    };
  }

  return { valid: true };
}
