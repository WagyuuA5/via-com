import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Marquee, Reveal } from "@/components/motion";
import type { AppLocale } from "@/lib/constants";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteContent } from "@/lib/site-content";
import { TestimonialsCarousel } from "./testimonials-carousel";

/**
 * Menampilkan bagian Dipercaya Oleh (D.5) dan Testimoni Klien (D.6)
 * HANYA bila ada data aktif di database (Aturan G: tanpa klien/testimoni contoh).
 */
export async function ClientsPlaceholderSection() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const [t, content] = await Promise.all([
    getTranslations("home.clients"),
    getPublicSiteContent(locale),
  ]);

  const { clientLogos, testimonials } = content;
  if (clientLogos.length === 0 && testimonials.length === 0) {
    return null;
  }

  return (
    <section className="vcom-section-divider bg-white py-16 md:py-20">
      <div className="vcom-container space-y-16">
        {clientLogos.length > 0 ? (
          <Reveal>
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              {/* Kiri: judul kecil, angka besar biru (data nyata), tautan portofolio */}
              <div className="space-y-3 lg:col-span-4">
                <p className="vcom-eyebrow">{t("eyebrow")}</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-[#0d6efd] sm:text-5xl">
                    {clientLogos.length}+
                  </span>
                  <span className="text-sm font-semibold text-[#111827]">
                    {isEn ? "Partner Organizations" : "Klien & Mitra"}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#6b7280]">
                  {t("title")}
                </p>
                <Link
                  href="/tentang#klien"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0d6efd] hover:underline"
                >
                  <span>{isEn ? "View Client Portfolio" : "Lihat Portofolio Klien"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {/* Kanan: marquee abu-abu -> berwarna saat hover, tepi memudar, jeda saat hover/fokus */}
              <div className="lg:col-span-8">
                <Marquee
                  ariaLabel={
                    isEn
                      ? "Trusted client logos"
                      : "Logo klien yang mempercayai Via Computer"
                  }
                  items={clientLogos.map((l) => ({
                    id: l.id,
                    name: l.name,
                    logoUrl: l.logoUrl,
                    url: l.url,
                  }))}
                />
              </div>
            </div>
          </Reveal>
        ) : null}

        {testimonials.length > 0 ? (
          <div className="space-y-8 rounded-3xl bg-purple-50/50 p-6 sm:p-10">
            <div className="space-y-3">
              <p className="text-xs font-bold tracking-wider text-[#6610f2] uppercase">
                {isEn ? "Client Testimonials" : "Testimoni Klien"}
              </p>
              <h2 className="vcom-h2 font-extrabold">
                {isEn
                  ? "What Our Clients Say"
                  : "Kata Klien Tentang Via Computer"}
              </h2>
              <span
                className="block h-1 w-[50px] rounded-full bg-[#6610f2]"
                aria-hidden="true"
              />
            </div>

            <TestimonialsCarousel items={testimonials} isEn={isEn} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
