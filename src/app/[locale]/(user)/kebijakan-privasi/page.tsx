import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocumentLayout } from "@/features/content/components/legal-document-layout";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { SITE_CONFIG } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: locale === "en" ? "Privacy Policy" : "Kebijakan Privasi",
    description:
      locale === "en"
        ? "How Via Computer collects, stores, and protects your personal data under Indonesian PDP Law."
        : "Penjelasan pengumpulan, penyimpanan, dan perlindungan data pribadi pengguna di Via Computer selaras UU PDP.",
    alternates: buildPageAlternates("/kebijakan-privasi", locale),
  };
}

export default async function KebijakanPrivasiPage() {
  const settings = await getPublicSiteSettings();
  const c = { ...SITE_CONFIG, ...settings };

  return (
    <LegalDocumentLayout
      title="Kebijakan Privasi"
      subtitle={`${c.companyLegalName} berkomitmen melindungi data pribadi Anda sesuai Undang-Undang Pelindungan Data Pribadi (UU PDP) Indonesia dan praktik keamanan data yang bertanggung jawab.`}
      sections={[
        {
          heading: "1. Data yang Kami Kumpulkan",
          paragraphs: [
            "Kami hanya mengumpulkan data yang relevan untuk menjalankan layanan yang Anda gunakan:",
          ],
          bullets: [
            "Data akun & profil: nama lengkap, alamat email, nomor telepon, nama perusahaan, dan jabatan.",
            "Data alamat & titik peta opsional: nama penerima, alamat jalan, kota/kecamatan, kode pos, serta koordinat pin peta (jika Anda memilih menandainya).",
            "Data transaksi & layanan: permintaan penawaran sewa (RFQ) beserta dokumen pendukung, pesanan B2C & bukti transfer, tiket servis beserta foto kondisi perangkat, dan data penautan garansi.",
            "Data keamanan teknis: hash alamat IP satu arah (tidak menyimpan IP mentah) untuk mencegah penyalahgunaan pada form publik cek garansi dan kontak.",
          ],
        },
        {
          heading: "2. Tujuan Penggunaan & Penyimpanan Data",
          paragraphs: [
            "Data digunakan semata-mata untuk memproses penawaran sewa, pesanan, pengantaran Jabodetabek, verifikasi pembayaran, servis, klaim garansi, serta komunikasi layanan pelanggan.",
            "Data dan dokumen privat (bukti transfer, dokumen RFQ, foto servis) disimpan secara terenkripsi di infrastruktur database dan penyimpanan privat Supabase dengan kontrol akses Row Level Security (RLS).",
          ],
        },
        {
          heading: "3. Cookie Fungsional",
          paragraphs: [
            "Situs ini hanya menggunakan cookie fungsional yang diperlukan untuk menjaga sesi masuk (autentikasi Supabase) dan preferensi bahasa antarmuka (ID/EN). Kami tidak menempatkan cookie pelacakan iklan pihak ketiga.",
          ],
        },
        {
          heading: "4. Hak Subjek Data",
          paragraphs: [
            "Anda berhak mengakses, memperbarui profil Anda secara langsung di /akun/profil, serta mengajukan permintaan ekspor salinan data atau penghapusan data pribadi melalui halaman /akun/privasi. Data transaksi/faktur tertentu dapat tetap disimpan sesuai kewajiban hukum dan perpajakan.",
          ],
        },
        {
          heading: "5. Kontak Pengendali Data",
          paragraphs: [
            `Untuk pertanyaan atau permintaan terkait privasi data pribadi, hubungi Pengendali Data ${c.companyLegalName} di ${c.legalConfig.dataControllerEmail} atau ${c.email}.`,
          ],
        },
      ]}
    />
  );
}
