import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ContactForm } from "@/features/contact/components/contact-form";
import { CoverageMapLazy } from "@/features/delivery/components/coverage-map-lazy";
import { buildPageAlternates } from "@/features/seo/alternates";
import { formatOperatingHours } from "@/lib/operating-hours";
import { getPublicSiteSettings } from "@/lib/public-settings";
import {
  buildGoogleMapsDirectionsUrl,
  buildOpenStreetMapUrl,
  formatTelHref,
} from "@/lib/store-profile";
import {
  buildContextWhatsAppMessage,
  buildWaLink,
  formatWhatsAppDisplay,
} from "@/lib/whatsapp";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Contact Us" : "Hubungi Kami",
    description: isEn
      ? "Contact Via Computer for corporate laptop rentals, purchases, delivery schedules, or technical support."
      : "Hubungi tim Via Computer untuk penawaran sewa korporat, pembelian perangkat, pengantaran, atau dukungan teknis.",
    alternates: buildPageAlternates("/kontak", locale),
  };
}

export default async function KontakPage() {
  const [locale, settings] = await Promise.all([
    getLocale(),
    getPublicSiteSettings(),
  ]);
  const isEn = locale === "en";
  const waMsg = buildContextWhatsAppMessage(
    { type: "contact" },
    isEn ? "en" : "id"
  );

  const officeCoords =
    settings.officeLatitude !== null && settings.officeLongitude !== null
      ? { lat: settings.officeLatitude, lng: settings.officeLongitude }
      : null;
  const hasCoords = officeCoords !== null;
  const googleMapsUrl = buildGoogleMapsDirectionsUrl(
    settings.officeAddress,
    officeCoords
  );
  const osmUrl = buildOpenStreetMapUrl(settings.officeAddress, officeCoords);

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10">
      <section className="max-w-3xl space-y-2">
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {isEn ? "Contact Via Computer" : "Hubungi Via Computer"}
        </h1>
        <p className="text-base text-muted-foreground">
          {isEn
            ? "Reach our team for corporate rental quotes, B2C orders, Jabodetabek delivery, or technical servicing."
            : "Tim kami siap membantu kebutuhan sewa korporat, pembelian unit, pengantaran Jabodetabek, dan layanan servis."}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-base">
                {settings.companyLegalName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>{settings.officeAddress}</span>
                </div>
                <div className="flex flex-wrap gap-2 pl-6">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/50"
                  >
                    <span>{isEn ? "Directions (Google Maps)" : "Petunjuk arah"}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={osmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/50"
                  >
                    <span>OpenStreetMap</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
                  className="hover:text-primary hover:underline"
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

              {settings.whatsappContacts.length > 0 ? (
                <div className="space-y-2.5 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-foreground">
                    {isEn ? "WhatsApp Official Contacts" : "Kontak WhatsApp Resmi"}
                  </p>
                  {settings.whatsappContacts.map((contact) => {
                    const href = buildWaLink(contact.number, waMsg);
                    if (!href) return null;
                    return (
                      <Button
                        key={contact.id}
                        variant="outline"
                        size="md"
                        asChild
                        className="w-full justify-between"
                      >
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <MessageCircle
                              className="h-4 w-4 text-[#15803D]"
                              aria-hidden="true"
                            />
                            <span>
                              {contact.label}
                              {contact.role ? ` — ${contact.role}` : ""}
                            </span>
                          </span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {formatWhatsAppDisplay(contact.number)}
                          </span>
                        </a>
                      </Button>
                    );
                  })}
                  <p className="text-xs text-muted-foreground">
                    {isEn
                      ? `Replies during business hours (${formatOperatingHours(settings.operatingHoursSchedule, "en")})`
                      : `Balasan pada jam kerja (${formatOperatingHours(settings.operatingHoursSchedule, "id")})`}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <ContactForm />
        </div>
      </div>

      {hasCoords ? (
        <section aria-label={isEn ? "Office Location Map" : "Peta Lokasi"}>
          <ClientMessagesProvider namespaces={["delivery"]}>
            <CoverageMapLazy zones={[]} />
          </ClientMessagesProvider>
        </section>
      ) : null}
    </div>
  );
}
