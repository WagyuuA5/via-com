import { getLocale } from "next-intl/server";
import { Marquee, Reveal } from "@/components/motion";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";

/**
 * Bagian "Dipercaya Oleh — Mitra Kami" di Beranda (Fase 21):
 * - Desktop: kiri teks "DIPERCAYA OLEH" dan "Mitra Kami" (tanpa angka dan tanpa tautan portofolio);
 *   kanan marquee logo berjalan kanan ke kiri, abu-abu lalu berwarna saat hover, tepi memudar.
 * - HP: teks di atas marquee logo.
 * - Disembunyikan otomatis bila belum ada logo yang berkas gambarnya tersedia.
 */
export async function ClientsPlaceholderSection() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const content = await getPublicSiteContent(locale);

  const validLogos = content.clientLogos.filter((l) =>
    Boolean(l.logoUrl && l.logoUrl.trim().length > 0)
  );

  if (validLogos.length === 0) {
    return null;
  }

  return (
    <section className="vcom-section-divider relative overflow-hidden bg-white py-10 md:py-12">
      <div className="vcom-container relative z-10">
        <Reveal>
          <div className="flex flex-col items-stretch gap-5 md:flex-row md:items-center md:gap-8 lg:gap-10">
            <div className="shrink-0 text-center md:w-[200px] md:border-r md:border-[#E2E8F0] md:pr-7 md:text-left lg:w-[224px] lg:pr-8">
              <p className="text-xs font-bold tracking-[0.14em] text-[#0A3D91] uppercase">
                {isEn ? "TRUSTED BY" : "DIPERCAYA OLEH"}
              </p>
              <h2 className="mt-1 text-[24px] leading-tight font-bold text-[#0B1220] md:text-[28px]">
                {isEn ? "Our Partners" : "Mitra Kami"}
              </h2>
              <span
                className="mx-auto mt-2.5 block h-1 w-[44px] rounded-full bg-[#0A3D91] md:mx-0"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0 flex-1">
              <Marquee
                ariaLabel={
                  isEn
                    ? "Trusted partner logos"
                    : "Logo mitra yang mempercayai Via Computama"
                }
                items={validLogos.map((l) => ({
                  id: l.id,
                  name: l.name,
                  logoUrl: l.logoUrl,
                  url: l.url,
                }))}
              />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
