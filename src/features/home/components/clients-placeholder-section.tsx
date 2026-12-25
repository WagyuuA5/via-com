import { getLocale } from "next-intl/server";
import { Marquee, Reveal } from "@/components/motion";
import type { AppLocale } from "@/lib/constants";
import { getPublicSiteContent } from "@/lib/site-content";

/**
 * Bagian "Dipercaya oleh" di Beranda (Fase 20):
 * - HANYA menampilkan marquee logo bergambar (tanpa teks nama, angka, atau tautan portofolio).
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
    <section className="vcom-section-divider relative overflow-hidden bg-white py-10 md:py-14">
      <div className="vcom-container relative z-10 space-y-6">
        <Reveal>
          <div className="text-center">
            <h2 className="text-[24px] font-bold text-[#0B1220] md:text-[32px]">
              {isEn ? "Trusted By" : "Dipercaya Oleh"}
            </h2>
            <span
              className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#0A3D91]"
              aria-hidden="true"
            />
          </div>

          <div className="mt-6">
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
        </Reveal>
      </div>
    </section>
  );
}
