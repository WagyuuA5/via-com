import { getShippingQuote } from "@/features/orders/shipping";
import { env } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import type {
  CoverageEvaluation,
  DeliveryWindow,
  DeliveryZoneGeo,
} from "./types";

/**
 * Normalisasi nama kota/kecamatan agar perbandingan konsisten terhadap spasi ganda & huruf kapital.
 */
export function normalizeZoneName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Mengevaluasi status jangkauan pengantaran dalam 3 kategori:
 * - "covered": kota & kecamatan cocok dengan tabel aktif delivery_zones (via getShippingQuote single source of truth)
 * - "needs_confirmation": kota masuk daftar Jabodetabek aktif, tetapi kecamatan belum terdaftar
 * - "outside": di luar kota/kabupaten Jabodetabek aktif
 */
export function evaluateCoverage(
  city: string,
  district: string,
  zones: DeliveryZoneGeo[]
): CoverageEvaluation {
  const normCity = normalizeZoneName(city);
  const normDistrict = normalizeZoneName(district);

  if (!normCity) {
    return {
      status: "outside",
      fee: null,
      etaDaysMin: null,
      etaDaysMax: null,
      zone: null,
    };
  }

  // Gunakan getShippingQuote sebagai single source of truth perhitungan ongkir
  if (normDistrict) {
    const quote = getShippingQuote(city.trim(), district.trim(), zones);
    if (quote.supported) {
      const geoZone =
        zones.find((z) => z.id === quote.zone.id) ??
        ({
          ...quote.zone,
          latitude: null,
          longitude: null,
          displayLabel: null,
        } satisfies DeliveryZoneGeo);

      return {
        status: "covered",
        fee: quote.fee,
        etaDaysMin: quote.etaDaysMin,
        etaDaysMax: quote.etaDaysMax,
        zone: geoZone,
      };
    }
  }

  const matchedCityZone = zones.find(
    (z) => normalizeZoneName(z.city) === normCity
  );

  if (matchedCityZone) {
    return {
      status: "needs_confirmation",
      fee: null,
      etaDaysMin: null,
      etaDaysMax: null,
      zone: null,
      matchedCity: matchedCityZone.city,
    };
  }

  return {
    status: "outside",
    fee: null,
    etaDaysMin: null,
    etaDaysMax: null,
    zone: null,
  };
}

export function getWindowDisplayLabel(
  windowId: DeliveryWindow | string | null | undefined,
  locale: "id" | "en" = "id"
): string {
  if (!windowId) return "-";
  const found = SITE_CONFIG.deliveryWindows.find((w) => w.id === windowId);
  if (!found) return windowId;
  const label = locale === "en" ? found.labelEn : found.labelId;
  return `${label} (${found.hours})`;
}

export function formatDeliveryDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function buildOpenStreetMapUrl(lat: number, lng: number): string {
  const latStr = lat.toFixed(6);
  const lngStr = lng.toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${latStr}&mlon=${lngStr}#map=16/${latStr}/${lngStr}`;
}

export function buildDeliveryWhatsAppUrl(
  message: string,
  whatsappNumber?: string
): string | null {
  const raw = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = raw.replace(/\D/g, "");
  if (!cleanPhone) return null;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
