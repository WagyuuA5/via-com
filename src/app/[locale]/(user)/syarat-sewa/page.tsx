import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocumentLayout } from "@/features/content/components/legal-document-layout";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: locale === "en" ? "Corporate Rental Terms" : "Syarat Sewa Korporat",
    description:
      locale === "en"
        ? "Terms and conditions for B2B corporate laptop and PC rentals at Via Computama."
        : "Ketentuan penyewaan laptop, PC, dan workstation korporat (B2B) di Via Computama.",
    alternates: buildPageAlternates("/syarat-sewa", locale),
  };
}

export default async function SyaratSewaPage() {
  const settings = await getPublicSiteSettings();
  const c = { ...SITE_CONFIG, ...settings };

  return (
    <LegalDocumentLayout
      title="Syarat & Ketentuan Sewa Korporat"
      subtitle={`Ketentuan khusus penyewaan perangkat IT B2B melalui ${c.companyLegalName}. Klausul final dapat disesuaikan dalam kontrak/PO resmi kedua belah pihak.`}
      sections={[
        {
          heading: "1. Pengajuan Penawaran (RFQ) & Persetujuan",
          paragraphs: [
            "Harga estimasi pada halaman pengajuan bersifat indikatif. Harga final, ketersediaan unit, jadwal kirim, serta syarat pembayaran tercantum dalam dokumen penawaran resmi (quotation) dan Purchase Order (PO) yang disetujui.",
          ],
        },
        {
          heading: "2. Deposit & Keterlambatan Pengembalian",
          paragraphs: [
            `Besaran jaminan/deposit: ${c.legalConfig.rentalDepositPlaceholder}.`,
            `Denda keterlambatan pengembalian atau pembayaran: ${c.legalConfig.rentalLateFeePlaceholder}.`,
          ],
        },
        {
          heading: "3. Pengantaran, Serah Terima & Penarikan Unit",
          paragraphs: [
            "Setiap unit diperiksa kelengkapan dan fungsi fisiknya bersama perwakilan penyewa saat serah terima maupun saat penarikan di akhir masa sewa, dibuktikan dengan Berita Acara Serah Terima (BAST).",
          ],
        },
        {
          heading: "4. Pemeliharaan, Kerusakan & Kehilangan",
          paragraphs: [
            "Kerusakan perangkat keras akibat pemakaian wajar ditangani melalui mekanisme tiket servis Via Computama. Kerusakan akibat kelalaian berat, cairan, benturan, modifikasi tidak sah, atau kehilangan unit menjadi tanggung jawab penyewa sesuai nilai ganti rugi yang disepakati dalam perjanjian sewa.",
          ],
        },
        {
          heading: "5. Force Majeure & Hukum yang Berlaku",
          paragraphs: [
            `Kewajiban para pihak dapat ditangguhkan sementara apabila terjadi keadaan kahar yang dibuktikan secara tertulis. Ketentuan ini diatur berdasarkan ${c.legalConfig.governingLaw}.`,
          ],
        },
      ]}
    />
  );
}
