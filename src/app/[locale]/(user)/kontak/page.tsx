import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      ? "Contact Via Computer for corporate laptop rentals, purchases, Indonesia-wide delivery coordination, or technical support."
      : "Hubungi tim Via Computer untuk penawaran sewa korporat, pembelian perangkat, pengantaran seluruh Indonesia, atau dukungan teknis.",
    alternates: buildPageAlternates("/kontak", locale),
  };
}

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

  const mapsQuery = officeCoords
    ? `${officeCoords.lat},${officeCoords.lng}`
    : `${REAL_STORE_PROFILE.mapsListingName}, ${settings.officeAddress}`;

  const googleMapsUrl = buildGoogleMapsDirectionsUrl(
    `${REAL_STORE_PROFILE.mapsListingName}, ${settings.officeAddress}`,
    officeCoords
  );

  // Embed Google Maps gratis tanpa API key berbayar (HANYA di halaman Kontak)
  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapsQuery)}&z=16&output=embed`;

  return (
    <div className="pb-14">
      {/* Header Biru Korporat */}
      <section
        className="relative overflow-hidden py-12 text-white md:py-16"
        style={{ backgroundImage: "var(--hero-gradient)" }}
      >
        <div
          aria-hidden="true"
          className="vcom-hero-grid pointer-events-none absolute inset-0 opacity-60"
        />
        <div className="vcom-container relative z-10 max-w-3xl space-y-3">
          <p className="text-xs font-bold tracking-wider text-sky-200 uppercase">
            {isEn ? "Contact & Store Location" : "Kontak & Lokasi Toko"}
          </p>
          <h1 className="vcom-h1 font-extrabold text-white">
            {isEn ? "Contact Via Computer" : "Hubungi Via Computer"}
          </h1>
          <p className="text-base leading-relaxed text-blue-100">
            {isEn
              ? "Reach our team for corporate rental quotes, B2C orders, nationwide Indonesia delivery coordination, or technical servicing."
              : "Tim kami siap membantu kebutuhan sewa korporat, pembelian unit, pengantaran ke seluruh Indonesia, dan layanan servis."}
          </p>
        </div>
      </section>

      {/* Kiri: Form Kirim Pesan | Kanan: Google Maps Embed + Kartu Via Computer */}
      <div className="vcom-container mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ContactForm />
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Google Maps tersemat (gratis tanpa API key) */}
          <Card className="vcom-elev-2 overflow-hidden border-border/80">
            <div className="relative h-64 w-full bg-surface-muted">
              <iframe
                title={
                  isEn
                    ? "Via Computer Location on Google Maps"
                    : "Lokasi Via Computer di Google Maps"
                }
                src={googleMapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
              />
            </div>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <span className="truncate text-xs font-semibold text-foreground">
                {REAL_STORE_PROFILE.mapsListingName} — Tangerang
              </span>
              <Button variant="outline" size="sm" asChild className="shrink-0">
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{isEn ? "Open in Maps" : "Buka di Maps"}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </Button>
            </CardContent>
          </Card>

          {/* Kartu Info Via Computer */}
          <Card className="vcom-elev-1 border-border/80">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                {settings.brandName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{settings.officeAddress}</span>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <a
                  href={formatTelHref(settings.phoneDisplay)}
                  className="hover:text-primary hover:underline"
                >
                  {settings.phoneDisplay}
                </a>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <a
                  href={`mailto:${settings.email}`}
                  className="break-all hover:text-primary hover:underline"
                >
                  {settings.email}
                </a>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  {formatOperatingHours(
                    settings.operatingHoursSchedule,
                    isEn ? "en" : "id"
                  )}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
