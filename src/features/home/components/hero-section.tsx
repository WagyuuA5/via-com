import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  CheckCircle2,
  Laptop,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { getPublicSiteContent } from "@/lib/site-content";
import { MobileFloatingCta } from "./mobile-floating-cta";

export async function HeroSection() {
  const locale = (await getLocale()) as AppLocale;
  const [t, content, settings] = await Promise.all([
    getTranslations("home"),
    getPublicSiteContent(locale),
    getPublicSiteSettings(),
  ]);

  const hero = content.homeHero;
  const headline = hero?.headline?.trim() || t("heroTitle");
  const subheadline = hero?.subheadline?.trim() || t("heroSubtitle");
  const primaryCta = hero?.primary_cta_label?.trim() || t("heroPrimaryCta");
  const secondaryCta = hero?.secondary_cta_label?.trim() || t("heroSecondaryCta");
  const heroImagePath = hero?.image_path?.trim() || null;

  const highlights = [
    t("heroVisualItems.qc"),
    t("heroVisualItems.sla"),
    t("heroVisualItems.b2b"),
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-surface-subtle/90 via-background to-background py-12 md:py-20">
        {/* Latar gradien ambient halus (CSS-only, dimatikan pada reduced/lite) */}
        <div
          aria-hidden="true"
          className="vcom-hero-ambient pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-gradient-to-br from-blue-400/15 via-sky-300/15 to-transparent blur-3xl"
        />

        <div className="vcom-container relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge className="vcom-elev-1 inline-flex items-center gap-1.5 border border-primary/20 bg-surface px-3 py-1 text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("heroBadge")}</span>
            </Badge>

            <h1 className="vcom-h1 font-bold text-foreground">{headline}</h1>

            <p className="vcom-prose text-base leading-relaxed text-muted-foreground sm:text-lg">
              {subheadline}
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Button variant="primary" size="lg" asChild className="vcom-elev-2">
                <Link href="/penawaran">
                  <span>{primaryCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button variant="outline" size="lg" asChild>
                <Link href="/beli">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>{secondaryCta}</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <Card className="vcom-hero-float vcom-elev-2 border-primary/15 bg-surface/95">
              <CardContent className="space-y-5 p-6 sm:p-7">
                {heroImagePath ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-surface-muted">
                    <Image
                      src={heroImagePath}
                      alt={headline}
                      fill
                      priority
                      sizes="(min-width: 1024px) 420px, 100vw"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  /* Komposisi visual perangkat CSS/SVG ringan tanpa aset eksternal */
                  <div
                    aria-hidden="true"
                    className="relative overflow-hidden rounded-xl border border-primary/15 bg-gradient-to-br from-slate-900 via-blue-950 to-sky-900 p-5 text-white"
                  >
                    <div className="flex items-center justify-between text-[11px] text-sky-200/90">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Laptop className="h-3.5 w-3.5" />
                        Via Computer Enterprise Fleet
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-medium text-white">
                        <ShieldCheck className="h-3 w-3 text-sky-300" />
                        QC Pass
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 320 112"
                      fill="none"
                      className="mt-3 h-24 w-full"
                      role="presentation"
                    >
                      <rect
                        x="42"
                        y="10"
                        width="236"
                        height="80"
                        rx="10"
                        fill="#0F172A"
                        stroke="#38BDF8"
                        strokeOpacity="0.45"
                        strokeWidth="2"
                      />
                      <rect
                        x="54"
                        y="22"
                        width="92"
                        height="10"
                        rx="4"
                        fill="#38BDF8"
                        fillOpacity="0.8"
                      />
                      <rect
                        x="54"
                        y="40"
                        width="146"
                        height="7"
                        rx="3.5"
                        fill="#94A3B8"
                        fillOpacity="0.45"
                      />
                      <rect
                        x="54"
                        y="55"
                        width="116"
                        height="7"
                        rx="3.5"
                        fill="#94A3B8"
                        fillOpacity="0.3"
                      />
                      <rect
                        x="212"
                        y="22"
                        width="52"
                        height="52"
                        rx="8"
                        fill="#2563EB"
                        fillOpacity="0.35"
                        stroke="#60A5FA"
                        strokeOpacity="0.5"
                      />
                      <path
                        d="M227 48L235 56L250 40"
                        stroke="#38BDF8"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M20 96H300C300 102 292 106 284 106H36C28 106 20 102 20 96Z"
                        fill="#CBD5E1"
                        fillOpacity="0.85"
                      />
                    </svg>
                    {/* Kartu statistik mini dari data metrik nyata */}
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-white/10 px-3 py-2 backdrop-blur-xs">
                        <p className="text-sm font-bold text-white">
                          {settings.trustMetrics.slaResponse}
                        </p>
                        <p className="text-[11px] text-sky-100/80">
                          {t("metrics.slaResponseLabel")}
                        </p>
                      </div>
                      <div className="rounded-lg bg-white/10 px-3 py-2 backdrop-blur-xs">
                        <p className="text-sm font-bold text-white">
                          {settings.trustMetrics.unitCapacity}
                        </p>
                        <p className="text-[11px] text-sky-100/80">
                          {t("metrics.unitCapacityLabel")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="vcom-eyebrow">{t("heroVisualTitle")}</p>
                  <ul className="space-y-2.5">
                    {highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm font-medium text-foreground"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
      <MobileFloatingCta
        quoteLabel={primaryCta}
        whatsappLabel="WhatsApp"
      />
    </>
  );
}
