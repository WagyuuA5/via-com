import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";
import { MobileFloatingCta } from "./mobile-floating-cta";

/**
 * Hero Beranda (Bagian 8.1 — Disederhanakan):
 * - Tanpa lencana "Corporate IT Hardware Solutions · B2B & B2C"
 * - Tanpa kartu "Via Computama Fleet / Enterprise Readiness" & klaim "500+" / "1 Hari"
 * - HP: judul maks. 3 baris, 1 kalimat maks. 15 kata, dan 2 tombol
 * - Foto produk nyata tampil di kolom kanan hanya bila diunggah admin (hero.image_path)
 */
export async function HeroSection() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const [t, content] = await Promise.all([
    getTranslations("home"),
    getPublicSiteContent(locale),
  ]);

  const hero = content.homeHero;
  const headline = hero?.headline?.trim() || t("heroTitle");
  const subheadline = hero?.subheadline?.trim() || t("heroSubtitle");
  const primaryCta = hero?.primary_cta_label?.trim() || t("heroPrimaryCta");
  const secondaryCta =
    hero?.secondary_cta_label?.trim() ||
    (isEn ? "View Products" : "Lihat Produk");
  const heroImagePath = hero?.image_path?.trim() || null;

  return (
    <>
      <section
        className="relative overflow-hidden py-12 text-white md:py-20"
        style={{ backgroundImage: "var(--hero-gradient)" }}
      >
        {/* Pola grid halus transparan */}
        <div
          aria-hidden="true"
          className="vcom-hero-grid pointer-events-none absolute inset-0 opacity-70"
        />

        {/* Bentuk dekoratif melayang (hanya desktop, mati pada reduced/lite) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block"
        >
          <div className="vcom-shape-float-a absolute top-12 left-[8%] h-14 w-14 rounded-2xl border border-white/20 bg-white/8" />
          <div className="vcom-shape-float-b absolute right-[10%] bottom-14 h-20 w-20 rounded-full border border-sky-200/25 bg-sky-300/10" />
        </div>

        <div
          className={`vcom-container relative z-10 ${
            heroImagePath
              ? "grid grid-cols-1 items-center gap-10 lg:grid-cols-12"
              : "max-w-3xl text-center"
          }`}
        >
          <div
            className={`space-y-5 ${
              heroImagePath ? "lg:col-span-7" : "mx-auto"
            }`}
          >
            <h1 className="vcom-h1 line-clamp-3 font-extrabold text-white sm:line-clamp-none">
              {headline}
            </h1>

            <p
              className={`text-base leading-relaxed text-blue-100 sm:text-lg ${
                heroImagePath ? "vcom-prose" : "mx-auto max-w-2xl"
              }`}
            >
              {subheadline}
            </p>

            <div
              className={`flex flex-col gap-3 pt-2 sm:flex-row sm:items-center ${
                heroImagePath ? "" : "sm:justify-center"
              }`}
            >
              <Button variant="yellow" size="lg" asChild className="whitespace-nowrap">
                <Link href="/penawaran">
                  <span>{primaryCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                variant="outline"
                size="lg"
                asChild
                className="whitespace-nowrap border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                <Link href="/sewa">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>{secondaryCta}</span>
                </Link>
              </Button>
            </div>
          </div>

          {heroImagePath ? (
            <div className="relative hidden lg:col-span-5 lg:block">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/20 bg-slate-900/40 shadow-2xl">
                <Image
                  src={heroImagePath}
                  alt={headline}
                  fill
                  priority
                  sizes="440px"
                  className="object-cover"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <MobileFloatingCta quoteLabel={primaryCta} whatsappLabel="WhatsApp" />
    </>
  );
}
