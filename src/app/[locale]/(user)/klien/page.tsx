import type { Metadata } from "next";
import Image from "next/image";
import { getLocale } from "next-intl/server";
import { Building2, PenLine } from "lucide-react";
import { BgDecorations } from "@/components/motion/bg-decorations";
import { ReviewCard } from "@/features/reviews/components/review-card";
import { listApprovedReviews } from "@/features/reviews/queries";
import type { AppLocale } from "@/lib/constants";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteContent } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  return {
    title: isEn ? "Our Clients" : "Klien Kami",
    description: isEn
      ? "Organizations served by Via Computama and their verified reviews."
      : "Daftar perusahaan yang pernah dilayani Via Computama beserta ulasan resmi pelanggan.",
    alternates: {
      canonical: "/klien",
      languages: {
        id: "/klien",
        en: "/en/klien",
        "x-default": "/klien",
      },
    },
  };
}

/**
 * Halaman Klien (/klien) sesuai docs/DESIGN_SPEC.md Bagian 8.6:
 * - Daftar perusahaan yang pernah dilayani (logo atau nama, dikelola admin)
 * - Ulasan pelanggan yang disetujui
 * - Tombol "Tulis Ulasan"
 */
export default async function ClientsPage() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";

  const [siteContent, approvedReviews] = await Promise.all([
    getPublicSiteContent(locale),
    listApprovedReviews({ limit: 24 }),
  ]);

  const { clientLogos } = siteContent;

  return (
    <div className="bg-white">
      {/* Header halaman seragam */}
      <section
        className="relative flex min-h-[160px] items-center overflow-hidden bg-[#061B45] text-white md:min-h-[220px]"
        style={{
          backgroundImage:
            "linear-gradient(90deg, var(--header-from, #061B45), var(--header-to, #0A3D91))",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "50px 50px",
          }}
        />
        <div className="vcom-container relative z-10 py-8 text-center">
          <h1 className="text-[28px] font-bold leading-tight text-white md:text-[40px]">
            {isEn ? "Our Clients" : "Klien Kami"}
          </h1>
          <span
            className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#FF8A00]"
            aria-hidden="true"
          />
          <p className="mx-auto mt-3 max-w-2xl text-sm text-white/80 md:text-[15px]">
            {isEn
              ? "Companies and teams we have served for IT device rentals, sales, and maintenance, along with their verified reviews."
              : "Perusahaan dan instansi yang pernah dilayani Via Computama beserta ulasan pelanggan yang telah disetujui."}
          </p>
        </div>
      </section>

      <div className="vcom-container py-10 md:py-16 space-y-16">
        {/* Bagian 1: Daftar Klien / Perusahaan */}
        <section aria-labelledby="clients-list-heading" className="space-y-8">
          <div className="text-center">
            <h2
              id="clients-list-heading"
              className="text-[24px] font-bold text-[#0B1220] md:text-[32px]"
            >
              {isEn ? "Trusted By" : "Dipercaya Oleh"}
            </h2>
            <span
              className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#0A3D91]"
              aria-hidden="true"
            />
            <p className="mt-4 text-[15px] text-[#64748B]">
              {isEn
                ? "Organizations that have partnered with Via Computama with published permission."
                : "Daftar perusahaan dan mitra yang telah memberikan izin publikasi."}
            </p>
          </div>

          {clientLogos.length === 0 ? (
            <div className="mx-auto max-w-2xl rounded-[10px] border border-dashed border-[#E2E8F0] bg-[#F5F8FD] p-8 text-center">
              <Building2
                className="mx-auto h-8 w-8 text-[#0A3D91]"
                aria-hidden="true"
              />
              <p className="mt-3 text-base font-semibold text-[#0B1220]">
                {isEn
                  ? "Client portfolio is being updated"
                  : "Daftar klien sedang diperbarui"}
              </p>
              <p className="mt-1 text-sm text-[#56657A]">
                {isEn
                  ? "We only display partner names and logos with written permission."
                  : "Kami hanya menampilkan nama dan logo perusahaan yang telah memberikan izin tertulis."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {clientLogos.map((client) => {
                const inner = (
                  <div className="flex h-full min-h-[108px] flex-col items-center justify-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white p-4 text-center shadow-[0_2px_12px_rgba(17,24,39,0.06)] transition-transform hover:-translate-y-0.5">
                    {client.logoUrl ? (
                      <Image
                        src={client.logoUrl}
                        alt={client.name}
                        width={140}
                        height={48}
                        className="h-10 w-auto max-w-[140px] object-contain"
                      />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F8FD] text-[#0A3D91]">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[#0B1220]">
                      {client.name}
                    </span>
                    {client.isDemo ? (
                      <span className="inline-flex items-center rounded-full bg-[#FFF4E5] px-2 py-0.5 text-[10px] font-semibold text-[#9A4D00]">
                        {isEn ? "Sample" : "Contoh"}
                      </span>
                    ) : null}
                  </div>
                );

                return client.url ? (
                  <a
                    key={client.id}
                    href={client.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    {inner}
                  </a>
                ) : (
                  <div key={client.id}>{inner}</div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bagian 2: Ulasan Pelanggan Disetujui + Tombol Tulis Ulasan */}
        <section
          aria-labelledby="clients-reviews-heading"
          className="relative overflow-hidden space-y-8 rounded-2xl bg-[#F5F8FD] p-6 sm:p-10"
        >
          <BgDecorations />
          <div className="relative z-10 text-center">
            <h2
              id="clients-reviews-heading"
              className="text-[24px] font-bold text-[#0B1220] md:text-[32px]"
            >
              {isEn ? "Client Reviews" : "Ulasan Pelanggan"}
            </h2>
            <span
              className="mx-auto mt-3 block h-1 w-[50px] rounded-full bg-[#0A3D91]"
              aria-hidden="true"
            />
            <p className="mt-4 text-[15px] text-[#56657A]">
              {isEn
                ? "Verified feedback from customers who have worked with Via Computama."
                : "Apa kata mereka tentang layanan kami"}
            </p>
          </div>

          {approvedReviews.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-[10px] border border-[#E2E8F0] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0B1220]">
                {isEn
                  ? "No published customer reviews yet."
                  : "Belum ada ulasan pelanggan yang tayang."}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {isEn
                  ? "Share your experience after completing a rental, purchase, or repair order."
                  : "Bagikan pengalaman Anda setelah menggunakan layanan sewa, pembelian, atau servis kami."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {approvedReviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  isEn={isEn}
                  showServiceTag
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/ulasan#tulis-ulasan"
              className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full vcom-cta-gradient px-6 text-sm font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5"
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Write a Review" : "Tulis Ulasan"}</span>
            </Link>
            <Link
              href="/ulasan"
              className="inline-flex h-10 min-w-[220px] items-center justify-center whitespace-nowrap rounded-full vcom-more-gradient px-6 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5"
            >
              {isEn ? "View All Reviews →" : "Lihat Semua Ulasan →"}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
