import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocumentLayout } from "@/features/content/components/legal-document-layout";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: locale === "en" ? "Terms & Conditions" : "Syarat & Ketentuan",
    description:
      locale === "en"
        ? "General terms and conditions for using Via Computer services, purchases, rentals, and repairs."
        : "Syarat dan ketentuan umum penggunaan layanan, pembelian, penyewaan, dan servis di Via Computer.",
    alternates: buildPageAlternates("/syarat-ketentuan", locale),
  };
}

export default async function SyaratKetentuanPage() {
  const settings = await getPublicSiteSettings();
  const c = { ...SITE_CONFIG, ...settings };

  return (
    <LegalDocumentLayout
      title="Syarat & Ketentuan Umum"
      subtitle={`Ketentuan ini mengatur penggunaan situs web dan layanan ${c.companyLegalName} ("Via Computer") untuk penyewaan perangkat korporat, pembelian perangkat IT, pengantaran, serta layanan servis dan garansi.`}
      sections={[
        {
          heading: "1. Cakupan & Definisi",
          paragraphs: [
            `"Pengguna" berarti setiap individu atau badan hukum yang mengakses situs web atau membuat akun di Via Computer. "Layanan" mencakup pengajuan penawaran sewa korporat (RFQ), pembelian unit B2C, pengantaran Jabodetabek, pengecekan/klaim garansi, dan tiket servis.`,
          ],
        },
        {
          heading: "2. Akun, Hak, dan Kewajiban Pengguna",
          paragraphs: [
            "Pengguna wajib memberikan informasi yang akurat, menjaga kerahasiaan kata sandi, dan bertanggung jawab atas aktivitas pada akunnya. Pengguna dilarang menyalahgunakan fitur sistem, memanipulasi harga, atau mengganggu ketersediaan layanan.",
          ],
        },
        {
          heading: "3. Pembelian, Pembayaran & Kedaluwarsa Pesanan",
          paragraphs: [
            "Harga produk dan ongkos kirim yang berlaku adalah nilai yang dikonfirmasi oleh server pada saat pembuatan pesanan. Pesanan yang belum dibayar dalam batas waktu 24 jam dapat dibatalkan otomatis dan stok dilepas kembali.",
          ],
        },
        {
          heading: "4. Retur, Garansi & Tanggung Jawab Kerusakan",
          paragraphs: [
            c.returnPolicySummary,
            "Ketentuan rinci pengembalian dan pengecualian garansi tersedia pada halaman Kebijakan Retur & Garansi. Untuk servis, Pengguna disarankan mencadangkan seluruh data sebelum menyerahkan perangkat.",
          ],
        },
        {
          heading: "5. Keadaan Kahar (Force Majeure)",
          paragraphs: [
            "Via Computer tidak bertanggung jawab atas keterlambatan atau kegagalan pemenuhan kewajiban yang disebabkan oleh peristiwa di luar kendali wajar (bencana alam, gangguan jaringan nasional, pembatasan pemerintah, atau keadaan kahar lainnya).",
          ],
        },
        {
          heading: "6. Data Pribadi, Perubahan Kebijakan & Hukum Berlaku",
          paragraphs: [
            "Pemrosesan data pribadi diatur dalam Kebijakan Privasi Via Computer. Via Computer dapat memperbarui syarat ini sewaktu-waktu dengan mencantumkan tanggal pembaruan terbaru.",
            `Syarat dan ketentuan ini tunduk pada ${c.legalConfig.governingLaw}.`,
          ],
        },
        {
          heading: "7. Kontak Resmi",
          paragraphs: [
            `Pertanyaan terkait ketentuan ini dapat dikirimkan ke ${c.email} atau melalui halaman /kontak.`,
          ],
        },
      ]}
    />
  );
}
