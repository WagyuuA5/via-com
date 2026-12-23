import {
  formatOpeningHoursSchema,
  type OperatingHoursSchedule,
} from "@/lib/operating-hours";

export type OfficeCoordinates = {
  lat: number;
  lng: number;
};

export const REAL_STORE_PROFILE = {
  brandName: "Via Computer",
  email: "viacomputertangerang@gmail.com",
  phoneDisplay: "+62 857-1111-7108",
  phoneDigits: "6285711117108",
  streetAddress: "Jl. Inpres IX RT 05 RW 08 No. 54",
  district: "Larangan Ciledug",
  city: "Tangerang",
  province: "Banten",
  postalCode: "15154",
  country: "ID",
  fullAddress:
    "Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154",
} as const;

/**
 * Mengubah nomor telepon tampilan menjadi tautan `tel:+62...` yang valid.
 */
export function formatTelHref(phoneDisplay: string): string {
  const digits = phoneDisplay.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `tel:+62${digits.slice(1)}`;
  }
  return `tel:+${digits}`;
}

/**
 * Tautan gratis "Petunjuk arah" Google Maps tanpa API key.
 */
export function buildGoogleMapsDirectionsUrl(
  address: string,
  coords?: OfficeCoordinates | null
): string {
  const query =
    coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)
      ? `${coords.lat},${coords.lng}`
      : address.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Tautan gratis OpenStreetMap tanpa API key.
 */
export function buildOpenStreetMapUrl(
  address: string,
  coords?: OfficeCoordinates | null
): string {
  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    const lat = coords.lat.toFixed(6);
    const lng = coords.lng.toFixed(6);
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
  }
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address.trim())}`;
}

export type LocalBusinessJsonLdInput = {
  name: string;
  url: string;
  email: string;
  phoneDisplay: string;
  streetAddress?: string;
  addressLocality?: string;
  addressRegion?: string;
  postalCode?: string;
  operatingHoursSchedule: OperatingHoursSchedule;
  areaServed: string[];
  coords?: OfficeCoordinates | null;
};

/**
 * Membentuk objek JSON-LD `LocalBusiness` yang jujur:
 * - Memuat PostalAddress, telephone, email, openingHours terstruktur, areaServed.
 * - `geo` HANYA disertakan bila koordinat nyata sudah diisi (tidak menebak).
 * - Tanpa rating, ulasan, atau klaim tak terverifikasi.
 */
export function buildLocalBusinessJsonLd(input: LocalBusinessJsonLdInput) {
  const telephoneDigits = input.phoneDisplay.replace(/\D/g, "");
  const telephone = telephoneDigits ? `+${telephoneDigits}` : input.phoneDisplay;

  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: input.name,
    url: input.url,
    telephone,
    email: input.email,
    address: {
      "@type": "PostalAddress",
      streetAddress:
        input.streetAddress || REAL_STORE_PROFILE.streetAddress,
      addressLocality: input.addressLocality || REAL_STORE_PROFILE.city,
      addressRegion: input.addressRegion || REAL_STORE_PROFILE.province,
      postalCode: input.postalCode || REAL_STORE_PROFILE.postalCode,
      addressCountry: REAL_STORE_PROFILE.country,
    },
    openingHours: formatOpeningHoursSchema(input.operatingHoursSchedule),
    areaServed:
      input.areaServed.length > 0
        ? input.areaServed
        : ["Tangerang", "Tangerang Selatan", "Jakarta"],
  };

  if (
    input.coords &&
    Number.isFinite(input.coords.lat) &&
    Number.isFinite(input.coords.lng)
  ) {
    base.geo = {
      "@type": "GeoCoordinates",
      latitude: input.coords.lat,
      longitude: input.coords.lng,
    };
  }

  return base;
}
