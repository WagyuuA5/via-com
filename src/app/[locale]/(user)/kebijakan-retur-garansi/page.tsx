import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocumentLayout } from "@/features/content/components/legal-document-layout";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title:
      locale === "en"
        ? "Return & Warranty Policy"
        : "Kebijakan Retur & Garansi",
    description:
      locale === "en"
        ? "Return policy and warranty coverage details for devices purchased from Via Computama."
        : "Kebijakan pengembalian unit dan cakupan garansi pembelian perangkat di Via Computama.",
    alternates: buildPageAlternates("/kebijakan-retur-garansi", locale),
  };
}

export default async function KebijakanReturGaransiPage() {
  const settings = await getPublicSiteSettings();
  const c = { ...SITE_CONFIG, ...settings };

  return (
    <LegalDocumentLayout
      title="Kebijakan Retur & Garansi"
      subtitle="Ketentuan pengembalian unit cacat pabrik dan cakupan layanan garansi perangkat Via Computama."
      sections={[
        {
          heading: "1. Kebijakan Retur Pembelian B2C",
          paragraphs: [c.returnPolicySummary],
        },
        {
          heading: "2. Masa Berlaku & Verifikasi Garansi",
          paragraphs: [
            c.warrantyConfig.defaultDurationNote,
            "Status masa berlaku garansi dapat diperiksa kapan saja melalui halaman /garansi menggunakan nomor seri unit, dan dapat ditautkan ke akun Anda melalui /akun/garansi setelah pesanan selesai diantar.",
          ],
        },
        {
          heading: "3. Yang Termasuk dalam Cakupan Garansi",
          paragraphs: [],
          bullets: [...c.warrantyConfig.coverageItems],
        },
        {
          heading: "4. Pengecualian Garansi",
          paragraphs: [],
          bullets: [...c.warrantyConfig.exclusionItems],
        },
        {
          heading: "5. Prosedur Klaim Garansi",
          paragraphs: [
            "Masuk ke akun Via Computama, buka menu Garansi Saya (/akun/garansi), pilih garansi aktif, lalu klik Ajukan Klaim untuk membuat tiket servis bertipe klaim garansi. Progres penanganan dapat dipantau langsung di /akun/servis.",
          ],
        },
      ]}
    />
  );
}
