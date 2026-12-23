import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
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

  // Listing Maps "ViaComputer" (bukan VIA COMPUTER 2); koordinat dipakai hanya bila diisi admin
  const googleMapsUrl = buildGoogleMapsDirectionsUrl(
    `${REAL_STORE_PROFILE.mapsListingName}, ${settings.officeAddress}`,
    officeCoords
  );

  return (
    <div className="vcom-container space-y-10 py-8 sm:py-12">
      <section className="max-w-3xl space-y-2">
        <p className="vcom-eyebrow">
          {isEn ? "Contact & Store Location" : "Kontak & Lokasi Toko"}
        </p>
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {isEn ? "Contact Via Computer" : "Hubungi Via Computer"}
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          {isEn
            ? "Reach our team for corporate rental quotes, B2C orders, nationwide Indonesia delivery coordination, or technical servicing."
            : "Tim kami siap membantu kebutuhan sewa korporat, pembelian unit, pengantaran ke seluruh Indonesia, dan layanan servis."}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Card className="vcom-elev-1 border-border/80">
            <CardHeader>
              <CardTitle className="text-base">
                {settings.brandName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{settings.officeAddress}</span>
                </div>
                <div className="pl-6">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <span>
                      {isEn ? "Get Directions (Google Maps)" : "Petunjuk arah"}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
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

              <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                {isEn
                  ? "Need fast chat via WhatsApp? Use the floating WhatsApp button at the bottom-right corner to choose Admin 1 or Admin 2."
                  : "Butuh respon cepat lewat WhatsApp? Gunakan ikon WhatsApp mengambang di pojok kanan bawah untuk memilih Admin 1 atau Admin 2."}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
