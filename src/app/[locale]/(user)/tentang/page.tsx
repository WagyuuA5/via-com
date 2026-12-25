import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { CheckCircle2, Compass, Laptop, ShieldCheck, Target, Truck, Wrench } from "lucide-react";
import { Marquee } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TestimonialsCarousel } from "@/features/home/components/testimonials-carousel";
import { listApprovedReviews } from "@/features/reviews/queries";
import { buildPageAlternates } from "@/features/seo/alternates";
import type { AppLocale } from "@/lib/constants";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteContent } from "@/lib/site-content";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "About Via Computama" : "Tentang Via Computama",
    description: isEn
      ? "Profile, vision, mission, corporate laptop & PC rental, direct device sales, nationwide Indonesia delivery, and technical support."
      : "Profil, visi misi, penyewaan laptop & PC korporat, penjualan perangkat IT, pengantaran seluruh Indonesia, dan layanan servis Via Computama.",
    alternates: buildPageAlternates("/tentang", locale),
  };
}

export default async function TentangPage() {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const [settings, content, approvedReviews] = await Promise.all([
    getPublicSiteSettings(),
    getPublicSiteContent(locale),
    listApprovedReviews({ limit: 12 }),
  ]);

  return (
    <div className="pb-16">
      {/* Header Biru Korporat */}
      <section
        className="relative overflow-hidden py-12 text-white md:py-16"
        style={{ backgroundImage: "var(--hero-gradient)" }}
      >
        <div
          aria-hidden="true"
          className="vcom-hero-grid pointer-events-none absolute inset-0 opacity-60"
        />
        <div className="vcom-container relative z-10 max-w-3xl space-y-4">
          <p className="text-xs font-bold tracking-wider text-sky-200 uppercase">
            {settings.brandName}
          </p>
          <h1 className="vcom-h1 font-extrabold text-white">
            {isEn
              ? "Company Profile, Vision & Mission"
              : "Profil, Visi & Misi Via Computama"}
          </h1>
          <p className="text-base leading-relaxed text-blue-100 sm:text-lg">
            {isEn
              ? "Via Computama provides corporate laptop and workstation rentals, direct device purchases, Indonesia-wide delivery coordination, and technical support for organizations and individuals."
              : "Via Computama menyediakan penyewaan laptop dan workstation korporat, penjualan perangkat IT, koordinasi pengantaran ke seluruh Indonesia, serta layanan servis bagi perusahaan maupun perorangan."}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="yellow" size="lg" asChild>
              <Link href="/penawaran">
                {isEn ? "Request Corporate Quote" : "Ajukan Penawaran Sewa"}
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              asChild
              className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <Link href="/kontak">
                {isEn ? "Contact Our Team" : "Hubungi Tim Kami"}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="vcom-container mt-12 space-y-14">
        {/* Visi & Misi (draf netral, tanpa klaim angka/tahun/sertifikat palsu) */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="vcom-elev-2 border-primary/20">
            <CardHeader className="space-y-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-xl font-bold">
                {isEn ? "Our Vision" : "Visi Kami"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-[#6b7280]">
                {isEn
                  ? "To be a reliable, transparent, and responsive IT hardware partner supporting the productivity of businesses and professionals across Indonesia."
                  : "Menjadi mitra perangkat IT yang andal, transparan, dan responsif dalam mendukung produktivitas perusahaan serta profesional di seluruh Indonesia."}
              </p>
            </CardContent>
          </Card>

          <Card className="vcom-elev-2 border-primary/20">
            <CardHeader className="space-y-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600">
                <Target className="h-5 w-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-xl font-bold">
                {isEn ? "Our Mission" : "Misi Kami"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-[#6b7280]">
                {[
                  isEn
                    ? "Deliver inspected business-grade devices ready for daily operational use."
                    : "Menyediakan perangkat kerja yang telah diperiksa fungsinya sebelum serah terima.",
                  isEn
                    ? "Maintain clear pricing, shipping confirmation, and written warranty terms."
                    : "Menjaga transparansi harga, konfirmasi ongkir, dan ketentuan garansi tertulis.",
                  isEn
                    ? "Provide accessible technical assistance and responsive after-sales support."
                    : "Memberikan pendampingan teknis dan layanan purnajual yang mudah dijangkau.",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        {/* Layanan Utama */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Laptop,
              title: isEn ? "Corporate Rental" : "Sewa Korporat (B2B)",
              desc: isEn
                ? "Flexible multi-unit rental proposals with clear invoice workflows."
                : "Penawaran sewa multi-unit fleksibel dengan alur faktur yang jelas.",
            },
            {
              icon: ShieldCheck,
              title: isEn ? "Direct Purchase" : "Pembelian Langsung (B2C)",
              desc: isEn
                ? "Curated business laptops and PCs with transparent warranty verification."
                : "Pilihan laptop dan PC bisnis dengan verifikasi garansi transparan.",
            },
            {
              icon: Truck,
              title: isEn ? "Indonesia-Wide Delivery" : "Pengantaran Seluruh Indonesia",
              desc: isEn
                ? "Nationwide delivery coordination with manual admin shipping confirmation."
                : "Koordinasi pengantaran seluruh Indonesia dengan konfirmasi ongkir transparan.",
            },
            {
              icon: Wrench,
              title: isEn ? "Service & Warranty" : "Servis & Garansi",
              desc: isEn
                ? "Online ticket tracking for hardware diagnosis, repairs, and warranty claims."
                : "Pelacakan tiket online untuk diagnosis, perbaikan, dan klaim garansi.",
            },
          ].map((item) => (
            <Card key={item.title} className="vcom-elev-1 border-border/80">
              <CardHeader className="pb-2">
                <item.icon
                  className="mb-2 h-6 w-6 text-primary"
                  aria-hidden="true"
                />
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[#6b7280]">
                  {item.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Bagian Klien (tersembunyi bila belum ada data aktif di admin) */}
        {content.clientLogos.length > 0 ? (
          <section id="klien" className="scroll-mt-24 space-y-6">
            <div className="space-y-2">
              <p className="vcom-eyebrow">{isEn ? "Our Clients" : "Klien Kami"}</p>
              <h2 className="vcom-h2 font-extrabold">
                {isEn ? "Organizations We Support" : "Dipercaya oleh Klien"}
              </h2>
              <span className="vcom-section-bar" aria-hidden="true" />
            </div>
            <Marquee
              ariaLabel={
                isEn ? "Via Computama client list" : "Daftar klien Via Computama"
              }
              items={content.clientLogos.map((l) => ({
                id: l.id,
                name: l.name,
                logoUrl: l.logoUrl,
                url: l.url,
              }))}
            />
          </section>
        ) : null}

        {/* Bagian Testimoni (sumber: tabel reviews yang disetujui) */}
        {approvedReviews.length > 0 ? (
          <section id="testimoni" className="scroll-mt-24 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wider text-[#0A3D91] uppercase">
                {isEn ? "Testimonials" : "Testimoni"}
              </p>
              <h2 className="vcom-h2 font-extrabold">
                {isEn ? "Client Feedback" : "Testimoni Klien"}
              </h2>
              <span
                className="block h-1 w-[50px] rounded-full bg-[#0A3D91]"
                aria-hidden="true"
              />
            </div>
            <TestimonialsCarousel items={approvedReviews} isEn={isEn} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
