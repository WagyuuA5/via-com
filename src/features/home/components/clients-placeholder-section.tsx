import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Marquee, Reveal } from "@/components/motion";
import { BgDecorations } from "@/components/motion/bg-decorations";
import { listApprovedReviews } from "@/features/reviews/queries";
import type { AppLocale } from "@/lib/constants";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteContent } from "@/lib/site-content";
import { TestimonialsCarousel } from "./testimonials-carousel";

/**
 * Menampilkan bagian Dipercaya Oleh dan Testimoni Klien (Bagian 5):
 * - Sumber Testimoni Klien: tabel `reviews` (hanya disetujui + disorot ke beranda).
 * - Bila belum ada ulasan yang disetujui & disorot, seluruh section Testimoni Klien disembunyikan.
 */
export async function ClientsPlaceholderSection() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const [t, content, featuredReviews] = await Promise.all([
    getTranslations("home.clients"),
    getPublicSiteContent(locale),
    listApprovedReviews({ featuredOnly: true, limit: 12 }),
  ]);

  const { clientLogos } = content;
  if (clientLogos.length === 0 && featuredReviews.length === 0) {
    return null;
  }

  return (
    <section className="vcom-section-divider relative overflow-hidden bg-white py-10 md:py-16">
      <BgDecorations />
      <div className="vcom-container relative z-10 space-y-16">
        {clientLogos.length > 0 ? (
          <Reveal>
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-4">
                <p className="vcom-eyebrow">{t("eyebrow")}</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-[#0A3D91] sm:text-5xl">
                    {clientLogos.length}+
                  </span>
                  <span className="text-sm font-semibold text-[#0B1220]">
                    {isEn ? "Partner Organizations" : "Klien & Mitra"}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#64748B]">
                  {t("title")}
                </p>
                <Link
                  href="/klien"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A3D91] hover:underline"
                >
                  <span>
                    {isEn ? "View Client Portfolio" : "Lihat Portofolio Klien"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="lg:col-span-8">
                <Marquee
                  ariaLabel={
                    isEn
                      ? "Trusted client logos"
                      : "Logo klien yang mempercayai Via Computama"
                  }
                  items={clientLogos.map((l) => ({
                    id: l.id,
                    name: l.isDemo
                      ? `${l.name} (${isEn ? "Sample" : "Contoh"})`
                      : l.name,
                    logoUrl: l.logoUrl,
                    url: l.url,
                  }))}
                />
              </div>
            </div>
          </Reveal>
        ) : null}

        {featuredReviews.length > 0 ? (
          <div className="space-y-8 rounded-2xl bg-[#F5F8FD] p-6 sm:p-10">
            <div className="text-center">
              <h2 className="text-[24px] font-bold text-[#0B1220] md:text-[32px]">
                {isEn ? "Client Testimonials" : "Testimoni Klien"}
              </h2>
              <span
                className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#0A3D91]"
                aria-hidden="true"
              />
              <p className="mt-4 text-[15px] text-[#56657A]">
                {isEn
                  ? "What our clients say about our services"
                  : "Apa kata mereka tentang layanan kami"}
              </p>
            </div>

            <TestimonialsCarousel items={featuredReviews} isEn={isEn} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
