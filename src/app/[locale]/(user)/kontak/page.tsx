import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ContactForm } from "@/features/contact/components/contact-form";
import { CoverageMapLazy } from "@/features/delivery/components/coverage-map-lazy";
import { buildDeliveryWhatsAppUrl } from "@/features/delivery/utils";
import { buildPageAlternates } from "@/features/seo/alternates";
import { SITE_CONFIG } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Contact Us" : "Hubungi Kami",
    description: isEn
      ? "Contact V-com for corporate laptop rentals, purchases, delivery schedules, or technical support."
      : "Hubungi tim V-com untuk penawaran sewa korporat, pembelian perangkat, pengantaran, atau dukungan teknis.",
    alternates: buildPageAlternates("/kontak", locale),
  };
}

export default async function KontakPage() {
  const locale = await getLocale();
  const isEn = locale === "en";
  const waUrl = buildDeliveryWhatsAppUrl(
    isEn
      ? "Hello V-com team, I would like to inquire about your services."
      : "Halo tim V-com, saya ingin menanyakan layanan V-com."
  );

  const hasCoords =
    typeof SITE_CONFIG.warehouseLocation.lat === "number" &&
    typeof SITE_CONFIG.warehouseLocation.lng === "number";

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10">
      <section className="max-w-3xl space-y-2">
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          {isEn ? "Contact V-com" : "Hubungi V-com"}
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
                {SITE_CONFIG.companyLegalName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{SITE_CONFIG.officeAddress}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{SITE_CONFIG.operatingHours}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <a
                  href={`mailto:${SITE_CONFIG.email}`}
                  className="hover:text-primary hover:underline"
                >
                  {SITE_CONFIG.email}
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{SITE_CONFIG.phoneDisplay}</span>
              </div>

              {waUrl ? (
                <div className="pt-2">
                  <Button variant="primary" size="md" asChild className="w-full">
                    <a href={waUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isEn ? "Chat on WhatsApp" : "Hubungi via WhatsApp"}
                      </span>
                    </a>
                  </Button>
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
          <CoverageMapLazy zones={[]} />
        </section>
      ) : null}
    </div>
  );
}
