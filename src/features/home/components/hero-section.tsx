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
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { getPublicSiteContent } from "@/lib/site-content";
import { MobileFloatingCta } from "./mobile-floating-cta";

export async function HeroSection() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const [t, content, settings] = await Promise.all([
    getTranslations("home"),
    getPublicSiteContent(locale),
    getPublicSiteSettings(),
  ]);

  const hero = content.homeHero;
  const headline = hero?.headline?.trim() || t("heroTitle");
  const subheadline = hero?.subheadline?.trim() || t("heroSubtitle");
  const primaryCta = hero?.primary_cta_label?.trim() || t("heroPrimaryCta");
  const secondaryCta =
    hero?.secondary_cta_label?.trim() ||
    (isEn ? "View Products" : "Lihat Produk");
  const heroImagePath = hero?.image_path?.trim() || null;

  const highlights = [
    t("heroVisualItems.qc"),
    t("heroVisualItems.sla"),
    t("heroVisualItems.b2b"),
  ];

  return (
    <>
      <section
        className="relative overflow-hidden py-14 text-white md:py-20 lg:py-24"
        style={{ backgroundImage: "var(--hero-gradient)" }}
      >
        {/* Pola grid halus transparan */}
        <div
          aria-hidden="true"
          className="vcom-hero-grid pointer-events-none absolute inset-0 opacity-70"
        />

        {/* Bentuk dekoratif transparan melayang 6–10 detik (kotak, lingkaran, segitiga; mati pada reduced/lite) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="vcom-shape-float-a absolute top-12 left-[8%] h-14 w-14 rounded-2xl border border-white/20 bg-white/8" />
          <div className="vcom-shape-float-b absolute right-[10%] bottom-14 h-20 w-20 rounded-full border border-sky-200/25 bg-sky-300/10" />
          <svg
            viewBox="0 0 60 60"
            className="vcom-shape-float-c absolute top-20 right-[42%] h-12 w-12 text-white/15"
            fill="currentColor"
          >
            <polygon points="30,6 54,50 6,50" />
          </svg>
        </div>

        <div className="vcom-container relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 px-4 py-1.5 text-xs font-semibold tracking-wider text-white uppercase backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#ffc107]" aria-hidden="true" />
              <span>{t("heroBadge")}</span>
            </span>

            <h1 className="vcom-h1 font-extrabold text-white">{headline}</h1>

            <p className="vcom-prose text-base leading-relaxed text-blue-100 sm:text-lg">
              {subheadline}
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <Button variant="yellow" size="lg" asChild>
                <Link href="/penawaran">
                  <span>{primaryCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                variant="outline"
                size="lg"
                asChild
                className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                <Link href="/sewa">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>{secondaryCta}</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <div className="vcom-hero-float rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-[#0f2c59] sm:p-6">
              {heroImagePath ? (
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/20 bg-slate-900/40">
                  <Image
                    src={heroImagePath}
                    alt={headline}
                    fill
                    priority
                    sizes="(min-width: 1024px) 440px, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                /* Ilustrasi SVG perangkat bisnis buatan sendiri */
                <div
                  aria-hidden="true"
                  className="relative overflow-hidden rounded-xl border border-white/15 bg-gradient-to-br from-slate-900/90 via-blue-950/90 to-slate-900/90 p-5 text-white"
                >
                  <div className="flex items-center justify-between text-[11px] text-sky-200/90">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Laptop className="h-3.5 w-3.5 text-[#f97316]" />
                      Via Computer Fleet
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-white">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                      QC Ready
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 320 120"
                    fill="none"
                    className="mt-3 h-28 w-full"
                    role="presentation"
                  >
                    <rect
                      x="38"
                      y="10"
                      width="244"
                      height="84"
                      rx="12"
                      fill="#0F172A"
                      stroke="#38BDF8"
                      strokeOpacity="0.5"
                      strokeWidth="2"
                    />
                    <rect
                      x="54"
                      y="24"
                      width="96"
                      height="11"
                      rx="5"
                      fill="#0D6EFD"
                    />
                    <rect
                      x="54"
                      y="43"
                      width="150"
                      height="7"
                      rx="3.5"
                      fill="#94A3B8"
                      fillOpacity="0.55"
                    />
                    <rect
                      x="54"
                      y="58"
                      width="120"
                      height="7"
                      rx="3.5"
                      fill="#94A3B8"
                      fillOpacity="0.35"
                    />
                    <circle
                      cx="248"
                      cy="52"
                      r="18"
                      fill="#F97316"
                      fillOpacity="0.22"
                      stroke="#F97316"
                      strokeWidth="2"
                    />
                    <path
                      d="M241 52l5 5 10-11"
                      stroke="#FFC107"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M18 102h284c0 5-7 10-16 10H34c-9 0-16-5-16-10z"
                      fill="#CBD5E1"
                      fillOpacity="0.85"
                    />
                  </svg>
                </div>
              )}

              <ul className="mt-4 space-y-2.5">
                {highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-blue-50"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc107]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
                {[
                  {
                    value: settings.trustMetrics.slaResponse,
                    label: isEn ? "Quote SLA" : "Respon RFQ",
                  },
                  {
                    value: settings.trustMetrics.unitCapacity,
                    label: isEn ? "Fleet Ready" : "Kapasitas Unit",
                  },
                  {
                    value: settings.trustMetrics.minRental,
                    label: isEn ? "Min. Rental" : "Min. Sewa",
                  },
                ].map((m) => (
                  <div key={m.label} className="min-w-0">
                    <p className="truncate text-sm font-bold text-white sm:text-base">
                      {m.value}
                    </p>
                    <p className="truncate text-[11px] text-blue-200">
                      {m.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <MobileFloatingCta
        quoteLabel={primaryCta}
        whatsappLabel={isEn ? "Consult" : "Konsultasi"}
      />
    </>
  );
}
