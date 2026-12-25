import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/constants";
import { formatOperatingHours } from "@/lib/operating-hours";
import {
  ClipboardList,
  Cpu,
  MapPin,
  MessageCircle,
  SearchCheck,
  Wrench,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveDeliveryZonesGeo } from "@/features/delivery/queries";
import { buildDeliveryWhatsAppUrl } from "@/features/delivery/utils";
import { env } from "@/lib/env";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Servis Laptop & PC Jabodetabek — Diagnosis & Perbaikan | Via Computama",
  description:
    "Layanan servis laptop dan PC oleh teknisi internal Via Computama untuk diagnosis, perbaikan hardware, dan penggantian komponen di wilayah Jabodetabek.",
  openGraph: {
    title: "Servis Laptop & PC | Via Computama",
    description:
      "Buat tiket servis online, pantau progres perbaikan dari akun Anda, dan pilih antar sendiri atau jemput Jabodetabek.",
    url: `${env.appUrl}/servis`,
    type: "website",
  },
};

export default async function ServisPage() {
  const [locale, t, zones, settings] = await Promise.all([
    getLocale() as Promise<AppLocale>,
    getTranslations("service"),
    getActiveDeliveryZonesGeo(),
    getPublicSiteSettings(),
  ]);

  const distinctCities = Array.from(new Set(zones.map((z) => z.city))).sort(
    (a, b) => a.localeCompare(b, "id")
  );

  const waUrl = buildDeliveryWhatsAppUrl(
    t("waMessage"),
    settings.whatsappNumber
  );

  const faqItems = [
    { id: "faq-1", q: t("faq1Q"), a: t("faq1A") },
    { id: "faq-2", q: t("faq2Q"), a: t("faq2A") },
    { id: "faq-3", q: t("faq3Q"), a: t("faq3A") },
    { id: "faq-4", q: t("faq4Q"), a: t("faq4A") },
    { id: "faq-5", q: t("faq5Q"), a: t("faq5A") },
  ];

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10 sm:space-y-12">
      {/* Hero */}
      <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-subtle via-surface to-surface p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <Badge variant="secondary" className="gap-1.5">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </Badge>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            {t("pageTitle")}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("pageSubtitle")}
          </p>
          <p className="text-sm font-medium text-foreground">
            {SITE_CONFIG.serviceConfig.diagnosisFeeDisplay ??
              SITE_CONFIG.serviceConfig.costNotice}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="primary" size="lg" asChild>
              <Link href="/servis/baru">{t("ctaCreateTicket")}</Link>
            </Button>
            {waUrl ? (
              <Button variant="outline" size="lg" asChild>
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t("ctaWhatsApp")}</span>
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Ringkasan Layanan */}
      <section className="space-y-5">
        <h2 className="vcom-h2 font-bold text-foreground">
          {t("servicesTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <SearchCheck
                className="mb-2 h-6 w-6 text-primary"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{t("srv1Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("srv1Desc")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <Wrench
                className="mb-2 h-6 w-6 text-primary"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{t("srv2Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("srv2Desc")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader className="pb-2">
              <Cpu className="mb-2 h-6 w-6 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">{t("srv3Title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("srv3Desc")}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Cara Kerja 4 Langkah */}
      <section className="space-y-5">
        <h2 className="vcom-h2 font-bold text-foreground">
          {t("howItWorksTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: t("step1Title"), desc: t("step1Desc") },
            { title: t("step2Title"), desc: t("step2Desc") },
            { title: t("step3Title"), desc: t("step3Desc") },
            { title: t("step4Title"), desc: t("step4Desc") },
          ].map((s) => (
            <Card key={s.title} className="border-border/80">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm sm:text-base">{s.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  {s.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Area Penjemputan & Estimasi Waktu */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-border/80 lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{t("pickupAreaTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Penjemputan unit tersedia untuk wilayah Jabodetabek berikut:
            </p>
            <div className="flex flex-wrap gap-2">
              {distinctCities.map((city) => (
                <Badge key={city} variant="secondary">
                  {city}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              {locale === "en" ? "Drop-off" : "Antar sendiri"}:{" "}
              {SITE_CONFIG.serviceConfig.dropoffAddress} (
              {formatOperatingHours(
                SITE_CONFIG.serviceConfig.dropoffHoursSchedule,
                locale
              )}
              )
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ClipboardList
                className="h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <span>Estimasi Waktu & Biaya</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Estimasi Diagnosis</span>
              <span className="font-semibold text-foreground text-right">
                {SITE_CONFIG.serviceConfig.diagnosisEta}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Estimasi Perbaikan</span>
              <span className="font-semibold text-foreground text-right">
                {SITE_CONFIG.serviceConfig.repairEta}
              </span>
            </div>
            <p className="pt-2 text-xs text-muted-foreground">
              {SITE_CONFIG.serviceConfig.costNotice}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* FAQ */}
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
    </div>
  );
}
