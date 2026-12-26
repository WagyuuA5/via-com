import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import { getLocale } from "next-intl/server";
import { Building2, Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/features/contact/components/contact-form";
import { buildPageAlternates } from "@/features/seo/alternates";
import { formatOperatingHours } from "@/lib/operating-hours";
import { getPublicSiteSettings } from "@/lib/public-settings";
import {
  buildGoogleMapsDirectionsUrl,
  formatTelHref,
  REAL_STORE_PROFILE,
} from "@/lib/store-profile";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Contact Us" : "Hubungi Kami",
    description: isEn
      ? "Contact Via Computama for laptop rentals, device purchases, nationwide delivery coordination, or technical support."
      : "Hubungi tim Via Computama untuk sewa laptop, pembelian perangkat, pengantaran seluruh Indonesia, atau dukungan teknis.",
    alternates: buildPageAlternates("/kontak", locale),
  };
}

/**
 * Halaman Hubungi Kami (/kontak) — Tahap 3 (Bagian 3):
 * - Header 220 px (HP 160 px), gradien 90° #061B45 -> #0A3D91 + grid 50 px, judul 40/28 px, garis #FF8A00 50×4 px.
 * - Satu kolom memanjang max-w-[1100px] di tengah, celah 32 px antar blok:
 *   (1) Peta gambar selebar penuh (tanpa iframe; cadangan kartu alamat bila berkas belum ada),
 *   (2) Kartu informasi 4 butir berjajar,
 *   (3) Formulir "Kirim Pesan" selebar penuh.
 */
export default async function KontakPage() {
  const [locale, settings] = await Promise.all([
    getLocale(),
    getPublicSiteSettings(),
  ]);
  const isEn = locale === "en";

  const officeCoords =
    settings.officeLatitude !== null && settings.officeLongitude !== null
      ? { lat: settings.officeLatitude, lng: settings.officeLongitude }
      : null;

  const googleMapsUrl = buildGoogleMapsDirectionsUrl(
    `${REAL_STORE_PROFILE.mapsListingName}, ${settings.officeAddress}`,
    officeCoords
  );

  const mapAssetWebp = path.join(
    process.cwd(),
    "public",
    "brand",
    "peta-via-computer.webp"
  );
  const hasMapImage = fs.existsSync(mapAssetWebp);

  const operatingHoursText = formatOperatingHours(
    settings.operatingHoursSchedule,
    isEn ? "en" : "id"
  );

  return (
    <div className="bg-[#FFFFFF] pb-16">
      {/* 3.1 Header halaman: 220 px desktop / 160 px HP */}
      <section
        data-contact-header=""
        className="vcom-header-gradient relative flex h-[160px] items-center overflow-hidden text-white md:h-[220px]"
      >
        <div
          aria-hidden="true"
          className="vcom-hero-grid pointer-events-none absolute inset-0"
        />
        <div className="vcom-container relative z-10 max-w-[1100px] space-y-2.5">
          <h1 className="text-[28px] font-bold leading-tight text-white md:text-[40px]">
            {isEn ? "Contact Us" : "Hubungi Kami"}
          </h1>
          <span
            data-contact-header-bar=""
            className="block h-[4px] w-[50px] rounded-full bg-[#FF8A00]"
            aria-hidden="true"
          />
          <p className="max-w-2xl text-sm leading-relaxed text-white/80 md:text-[15px]">
            {isEn
              ? "Reach Via Computama for device rentals, purchases, nationwide delivery, or servicing."
              : "Hubungi Via Computama untuk kebutuhan sewa, pembelian perangkat, pengantaran, atau servis."}
          </p>
        </div>
      </section>

      {/* 3.2 Tata letak SATU KOLOM memanjang (max 1100 px, celah 32 px) */}
      <div
        data-contact-column=""
        className="mx-auto mt-8 w-full max-w-[1100px] space-y-[32px] px-4 md:px-3"
      >
        {/* (1) Peta selebar penuh (gambar statis tanpa iframe; cadangan kartu alamat bersih bila berkas belum ada) */}
        {hasMapImage ? (
          <div
            data-contact-map=""
            className="relative h-[220px] w-full overflow-hidden rounded-[12px] border border-[#E2E8F0] shadow-[0_2px_12px_rgba(17,24,39,0.08)] md:h-[360px]"
          >
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={
                isEn
                  ? "Open Via Computama location on Google Maps"
                  : "Buka lokasi Via Computama di Google Maps"
              }
              className="block h-full w-full"
            >
              <Image
                src="/brand/peta-via-computer.webp"
                alt={
                  isEn
                    ? "Google Maps location of Via Computama store"
                    : "Peta lokasi toko Via Computama di Google Maps"
                }
                fill
                sizes="(max-width: 1100px) 100vw, 1100px"
                className="object-cover"
              />
            </a>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute top-3 left-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-[#0A3D91] shadow-[0_2px_12px_rgba(17,24,39,0.18)] transition-colors hover:bg-[#F5F8FD]"
            >
              <span>{isEn ? "Open in Maps" : "Buka di Maps"}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-md bg-white/92 px-2.5 py-1 text-[11px] font-medium text-[#0B1220] shadow-xs">
              Citra © Google Maps
            </span>
          </div>
        ) : (
          <div
            data-contact-map-fallback=""
            className="flex flex-col items-start justify-between gap-4 rounded-[12px] border border-[#E2E8F0] bg-[#F5F8FD] p-5 shadow-[0_2px_12px_rgba(17,24,39,0.08)] sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A3D91] text-white">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#0B1220]">
                  {REAL_STORE_PROFILE.mapsListingName} — {settings.brandName}
                </p>
                <p className="text-sm text-[#475569]">
                  {settings.officeAddress}
                </p>
              </div>
            </div>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#0A3D91] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-colors hover:bg-[#061B45]"
            >
              <span>{isEn ? "Open in Maps" : "Buka di Maps"}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        )}

        {/* (2) Kartu informasi: 4 butir berjajar di desktop, bertumpuk di HP */}
        <section
          data-contact-info-card=""
          className="rounded-[10px] border border-[#E2E8F0] bg-white p-[20px] shadow-[0_2px_12px_rgba(17,24,39,0.08)]"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <Building2
              className="h-5 w-5 shrink-0 text-[#0A3D91]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-bold text-[#0A3D91]">
              {settings.brandName}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[#061B45]"
                aria-hidden="true"
              />
              <span className="text-[14px] leading-relaxed text-[#475569]">
                {settings.officeAddress}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <Phone
                className="mt-0.5 h-4 w-4 shrink-0 text-[#061B45]"
                aria-hidden="true"
              />
              <a
                href={formatTelHref(settings.phoneDisplay)}
                className="text-[14px] text-[#475569] hover:text-[#0A3D91] hover:underline"
              >
                {settings.phoneDisplay}
              </a>
            </div>

            <div className="flex items-start gap-3">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 text-[#061B45]"
                aria-hidden="true"
              />
              <a
                href={`mailto:${settings.email}`}
                className="break-all text-[14px] font-medium text-[#0A3D91] hover:underline"
              >
                {settings.email}
              </a>
            </div>

            <div className="flex items-start gap-3">
              <Clock
                className="mt-0.5 h-4 w-4 shrink-0 text-[#061B45]"
                aria-hidden="true"
              />
              <span className="text-[14px] leading-relaxed text-[#475569]">
                {operatingHoursText}
              </span>
            </div>
          </div>
        </section>

        {/* (3) Formulir "Kirim Pesan" selebar penuh */}
        <ContactForm />
      </div>
    </div>
  );
}
