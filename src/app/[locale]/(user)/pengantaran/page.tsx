import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/constants";
import { formatOperatingHours } from "@/lib/operating-hours";
import {
  CheckCircle2,
  Clock,
  ClipboardCheck,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CoverageChecker } from "@/features/delivery/components/coverage-checker";
import { CoverageMapLazy } from "@/features/delivery/components/coverage-map-lazy";
import { getActiveDeliveryZonesGeo } from "@/features/delivery/queries";
import { buildDeliveryWhatsAppUrl } from "@/features/delivery/utils";
import { env } from "@/lib/env";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Pengantaran Jabodetabek — Peta Jangkauan, Ongkir & Jadwal | Via Computer",
  description:
    "Cek jangkauan pengantaran armada internal Via Computer untuk sewa korporat dan pembelian laptop/PC di wilayah Jabodetabek, lengkap dengan peta, estimasi ongkir, dan jadwal kirim.",
  openGraph: {
    title: "Pengantaran Jabodetabek | Via Computer",
    description:
      "Cek jangkauan pengantaran, estimasi ongkos kirim, dan preferensi jadwal kirim Via Computer untuk wilayah Jabodetabek.",
    url: `${env.appUrl}/pengantaran`,
    type: "website",
  },
};

export default async function PengantaranPage() {
  const [locale, t, zones, settings] = await Promise.all([
    getLocale() as Promise<AppLocale>,
    getTranslations("delivery"),
    getActiveDeliveryZonesGeo(),
    getPublicSiteSettings(),
  ]);

  const distinctCities = Array.from(new Set(zones.map((z) => z.city))).sort(
    (a, b) => a.localeCompare(b, "id")
  );

  const waUrl = buildDeliveryWhatsAppUrl(
    t("waConfirmMessage", { location: "Jabodetabek" }),
    settings.whatsappNumber
  );

  // JSON-LD Service dengan areaServed murni dari tabel delivery_zones
  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Pengantaran Laptop & PC Jabodetabek Via Computer",
    serviceType: "IT Equipment Delivery",
    provider: {
      "@type": "Organization",
      name: settings.companyLegalName,
      url: env.appUrl,
    },
    areaServed: distinctCities.map((city) => ({
      "@type": "City",
      name: city,
    })),
    description: SITE_CONFIG.deliveryPromise,
  };

  const faqItems = [
    { id: "faq-1", q: t("faq1Q"), a: t("faq1A") },
    { id: "faq-2", q: t("faq2Q"), a: t("faq2A") },
    { id: "faq-3", q: t("faq3Q"), a: t("faq3A") },
    { id: "faq-4", q: t("faq4Q"), a: t("faq4A") },
    { id: "faq-5", q: t("faq5Q"), a: t("faq5A") },
  ];

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10 sm:space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />

      {/* Hero */}
      <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-subtle via-surface to-surface p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <Badge variant="secondary" className="gap-1.5">
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </Badge>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            {t("pageTitle")}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("pageSubtitle")}
          </p>
          <p className="text-sm text-foreground/90">
            {SITE_CONFIG.deliveryPromise}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="primary" size="lg" asChild>
              <Link href="/penawaran">{t("ctaStartRental")}</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/beli">{t("ctaShopNow")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <ClientMessagesProvider namespaces={["delivery"]}>
        {/* Coverage Checker */}
        <section aria-labelledby="coverage-checker-heading">
          <h2 id="coverage-checker-heading" className="sr-only">
            {t("checkerTitle")}
          </h2>
          <CoverageChecker
            zones={zones}
            whatsappNumber={settings.whatsappNumber}
          />
        </section>

        {/* Interactive Lazy Map */}
        <section aria-labelledby="coverage-map-heading">
          <h2 id="coverage-map-heading" className="sr-only">
            {t("mapTitle")}
          </h2>
          <CoverageMapLazy zones={zones} />
        </section>
      </ClientMessagesProvider>

      {/* Cara Kerja Pengantaran */}
      <section className="space-y-5">
        <h2 className="vcom-h2 font-bold text-foreground">
          {t("howItWorksTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <ClipboardCheck
                className="h-6 w-6 text-primary mb-2"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{t("howStep1Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("howStep1Desc")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <PackageCheck
                className="h-6 w-6 text-primary mb-2"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{t("howStep2Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("howStep2Desc")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <ShieldCheck
                className="h-6 w-6 text-primary mb-2"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{t("howStep3Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("howStep3Desc")}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Syarat Serah Terima & Jam Operasional */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-border/80 lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-lg">{t("handoverTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{t("handoverReq1")}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{t("handoverReq2")}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{t("handoverReq3")}</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="border-border/80 lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{t("hoursTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-semibold text-foreground">
              {formatOperatingHours(
                SITE_CONFIG.deliveryOperatingHoursSchedule,
                locale
              )}
            </p>
            <p className="text-muted-foreground">{t("hoursClosedNote")}</p>
            <div className="space-y-1.5 rounded-xl border border-border bg-muted/40 p-3 text-xs">
              {SITE_CONFIG.deliveryWindows.map((w) => (
                <div key={w.id} className="flex justify-between">
                  <span className="font-medium text-foreground">
                    {locale === "en" ? w.labelEn : w.labelId}
                  </span>
                  <span className="text-muted-foreground">{w.hours}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* FAQ Accordion */}
      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold text-foreground">{t("faqTitle")}</h2>
        <Card className="border-border/80">
          <CardContent className="p-4 sm:p-6">
            <Accordion type="single" collapsible className="w-full">
              {faqItems.map((item) => (
                <AccordionItem key={item.id} value={item.id}>
                  <AccordionTrigger className="text-left text-sm sm:text-base font-medium">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </section>

      {/* CTA WhatsApp */}
      <section className="rounded-3xl border border-primary/25 bg-surface-subtle/60 p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">
            Butuh konfirmasi jadwal atau pengiriman khusus korporat?
          </h2>
          <p className="text-sm text-muted-foreground">
            Tim logistik Via Computer siap membantu penjadwalan pengiriman multi-unit di
            Jabodetabek maupun proyek luar kota.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {waUrl ? (
            <Button variant="primary" size="lg" asChild>
              <a href={waUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t("ctaWhatsAppConfirm")}</span>
              </a>
            </Button>
          ) : null}
          <Button variant="outline" size="lg" asChild>
            <Link href="/penawaran">{t("ctaStartRental")}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
