import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { CheckCircle2, Laptop, ShieldCheck, Truck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildPageAlternates } from "@/features/seo/alternates";
import { Link } from "@/lib/i18n/navigation";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "About Via Computer" : "Tentang Via Computer",
    description: isEn
      ? "Corporate laptop & PC rental, B2C device sales, Jabodetabek delivery, and in-house technical support."
      : "Solusi penyewaan laptop & PC korporat, penjualan perangkat IT, pengantaran Jabodetabek, dan layanan servis internal.",
    alternates: buildPageAlternates("/tentang", locale),
  };
}

export default async function TentangPage() {
  const [locale, settings] = await Promise.all([
    getLocale(),
    getPublicSiteSettings(),
  ]);
  const isEn = locale === "en";

  return (
    <div className="vcom-container py-8 sm:py-12 space-y-10">
      <section className="rounded-3xl border border-border bg-gradient-to-br from-surface-subtle via-surface to-surface p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <Badge variant="secondary">{settings.companyLegalName}</Badge>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            {isEn
              ? "Reliable IT Hardware Partner for Indonesian Businesses"
              : "Mitra Perangkat IT Terpercaya untuk Bisnis di Indonesia"}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {isEn
              ? "Via Computer helps companies scale their teams smoothly with corporate laptop and workstation rentals, backed by direct purchase options, Jabodetabek fleet delivery, and in-house servicing."
              : "Via Computer membantu perusahaan menyediakan perangkat kerja secara cepat melalui penyewaan laptop dan workstation korporat, dilengkapi opsi pembelian langsung, pengantaran armada Jabodetabek, dan layanan servis internal."}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="primary" size="lg" asChild>
              <Link href="/penawaran">
                {isEn ? "Request Corporate Quote" : "Ajukan Penawaran Sewa"}
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/kontak">
                {isEn ? "Contact Our Team" : "Hubungi Tim Kami"}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Laptop,
            title: isEn ? "Corporate Rental" : "Sewa Korporat (B2B)",
            desc: isEn
              ? "Flexible multi-unit rental proposals with clear SLA and PO/invoice workflows."
              : "Penawaran sewa multi-unit fleksibel dengan alur PO dan faktur resmi.",
          },
          {
            icon: ShieldCheck,
            title: isEn ? "Direct Purchase" : "Pembelian Langsung (B2C)",
            desc: isEn
              ? "Curated business-grade laptops and PCs with transparent warranty verification."
              : "Pilihan laptop dan PC kelas bisnis dengan verifikasi garansi transparan.",
          },
          {
            icon: Truck,
            title: isEn ? "Jabodetabek Fleet" : "Pengantaran Jabodetabek",
            desc: isEn
              ? "Scheduled delivery and handover inspection across Greater Jakarta."
              : "Pengantaran terjadwal dengan pengecekan fisik saat serah terima.",
          },
          {
            icon: Wrench,
            title: isEn ? "Service & Warranty" : "Servis & Garansi",
            desc: isEn
              ? "Online ticket tracking for hardware diagnosis, repairs, and warranty claims."
              : "Pelacakan tiket online untuk diagnosis, perbaikan, dan klaim garansi.",
          },
        ].map((item) => (
          <Card key={item.title} className="border-border/80">
            <CardHeader className="pb-2">
              <item.icon
                className="mb-2 h-6 w-6 text-primary"
                aria-hidden="true"
              />
              <CardTitle className="text-base">{item.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {item.desc}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-4">
        <h2 className="vcom-h2 font-bold text-foreground">
          {isEn ? "Our Core Principles" : "Nilai Layanan Kami"}
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm text-muted-foreground">
          {[
            isEn
              ? "Transparent pricing and clear pre-approval before any paid repair."
              : "Transparansi biaya dan persetujuan jelas sebelum pengerjaan berbayar.",
            isEn
              ? "Device inspection prior to dispatch and during handover."
              : "Pengecekan perangkat sebelum dikirim maupun saat serah terima.",
            isEn
              ? "Responsive support for procurement, IT managers, and individual buyers."
              : "Dukungan responsif untuk tim procurement, IT manager, dan pembeli perorangan.",
            isEn
              ? "Data privacy and clear documentation across every transaction."
              : "Perlindungan data pribadi dan dokumentasi jelas di setiap transaksi.",
          ].map((val) => (
            <li key={val} className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <span>{val}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
