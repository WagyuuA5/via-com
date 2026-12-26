import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Privacy Policy" : "Kebijakan Privasi",
    description: isEn
      ? "How Via Computama collects, processes, stores, and protects personal data under Indonesian Law No. 27/2022 (UU PDP) and implementing regulations."
      : "Bagaimana Via Computama mengumpulkan, memproses, menyimpan, dan melindungi data pribadi sesuai UU No. 27 Tahun 2022 (UU PDP) dan peraturan pelaksanaannya.",
    alternates: buildPageAlternates("/kebijakan-privasi", locale),
  };
}

export default async function KebijakanPrivasiPage() {
  const [locale, settings] = await Promise.all([
    getLocale(),
    getPublicSiteSettings(),
  ]);
  const isEn = locale === "en";
  const businessName = settings.brandName || "Via Computama";

  if (isEn) {
    return (
      <article className="vcom-container max-w-4xl space-y-8 py-8 sm:py-12">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="vcom-eyebrow">Data Protection · UU 27/2022 &amp; PP 33/2026</p>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="text-sm text-muted-foreground">
            Data Controller: <strong className="text-foreground">{businessName}</strong>
            {settings.nib ? ` · NIB: ${settings.nib}` : ""}
            {settings.responsiblePerson
              ? ` · Person in Charge: ${settings.responsiblePerson}`
              : ""}
          </p>
        </header>

        <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              1. Scope &amp; Legal Basis
            </h2>
            <p>
              This Privacy Policy explains how {businessName} (&ldquo;we&rdquo;) collects, uses,
              stores, and safeguards personal data through our website and customer portal in
              alignment with Law No. 27 of 2022 on Personal Data Protection (UU PDP), Government
              Regulation No. 33 of 2026 (effective 16 January 2027), Law No. 11 of 2008 as last
              amended by Law No. 1 of 2024 (ITE Law), and Government Regulation No. 80 of 2019
              (PMSE). We process personal data based on your explicit consent, performance of a
              purchase/rental/service contract, statutory obligations, or legitimate operational
              interests such as fraud prevention.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              2. Personal Data We Collect
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">Account &amp; Identity:</strong> full name,
                email address, phone number, and optional company name for corporate rental quotes.
              </li>
              <li>
                <strong className="text-foreground">Delivery Address:</strong> recipient name,
                phone number, street/RT/RW/village/district/city/province/postal code, landmarks,
                optional Google Maps link or device GPS coordinates (with browser permission).
              </li>
              <li>
                <strong className="text-foreground">Transactions &amp; Support:</strong> purchase
                orders, corporate rental RFQs, manual shipping negotiation history, uploaded
                payment proofs, device serial numbers for warranty checks, service ticket photos
                (EXIF/GPS metadata stripped server-side), and contact inquiries.
              </li>
              <li>
                <strong className="text-foreground">Security Logs:</strong> hashed IP addresses for
                anti-abuse rate limiting and administrative audit records.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              3. Third-Party Processors &amp; Server Locations
            </h2>
            <p>
              We do not sell personal data. To operate the service reliably, we rely on:
              <strong> Supabase</strong> (PostgreSQL database, authentication, and private file
              storage, hosted in Asia-Pacific/Singapore region), <strong>Vercel</strong> (web
              application hosting), <strong>Cloudflare Turnstile</strong> (bot protection),
              <strong> transactional email relay</strong> (Google Apps Script / Resend for order
              and quote notifications), and <strong>WhatsApp</strong> (click-to-chat initiated
              solely by you).
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              4. Cookies
            </h2>
            <p>
              We use strictly functional cookies only: authentication session cookies and your
              language preference cookie (<code>NEXT_LOCALE</code>). We do not deploy third-party
              advertising or cross-site tracking cookies.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              5. Retention Period &amp; Data Security
            </h2>
            <p>
              Account and transaction records are retained as long as your account is active or as
              required by Indonesian tax, accounting, and statutory retention obligations. Uploaded
              customer images have EXIF/GPS metadata stripped before storage, and database access
              is strictly isolated via Row Level Security (RLS).
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              6. Your Data Subject Rights
            </h2>
            <p>
              Under UU PDP, you have the right to access, obtain a copy of, rectify, restrict,
              withdraw consent for, or request deletion/anonymization of your personal data.
              Logged-in users can submit requests directly via{" "}
              <Link href="/akun/privasi" className="font-semibold text-primary underline">
                Account Privacy Portal (/akun/privasi)
              </Link>{" "}
              or by emailing{" "}
              <a
                href={`mailto:${settings.email}`}
                className="font-semibold text-primary underline"
              >
                {settings.email}
              </a>
              .
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              7. Personal Data Breach Notification
            </h2>
            <p>
              In the event of a confirmed personal data breach affecting your data, we will notify
              affected data subjects and the relevant Indonesian authority within 3×24 hours in
              accordance with Article 46 of UU PDP, detailing the data affected, timing, and
              remediation steps.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              8. Data Controller Contact
            </h2>
            <p>
              {businessName} · {settings.officeAddress} · Email:{" "}
              <a
                href={`mailto:${settings.email}`}
                className="font-semibold text-primary underline"
              >
                {settings.email}
              </a>{" "}
              · Phone: {settings.phoneDisplay}.
            </p>
          </div>
        </section>
      </article>
    );
  }

  return (
    <article className="vcom-container max-w-4xl space-y-8 py-8 sm:py-12">
      <header className="space-y-2 border-b border-border pb-6">
        <p className="vcom-eyebrow">Pelindungan Data · UU 27/2022 &amp; PP 33/2026</p>
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          Kebijakan Privasi
        </h1>
        <p className="text-sm text-muted-foreground">
          Pengendali Data Pribadi:{" "}
          <strong className="text-foreground">{businessName}</strong>
          {settings.nib ? ` · NIB: ${settings.nib}` : ""}
          {settings.responsiblePerson
            ? ` · Penanggung Jawab: ${settings.responsiblePerson}`
            : ""}
        </p>
      </header>

      <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            1. Ruang Lingkup &amp; Dasar Pemrosesan
          </h2>
          <p>
            Kebijakan Privasi ini menjelaskan bagaimana {businessName} (&ldquo;kami&rdquo;)
            mengumpulkan, menggunakan, menyimpan, dan melindungi data pribadi Anda melalui situs
            web dan portal akun pelanggan selaras dengan UU No. 27 Tahun 2022 tentang Pelindungan
            Data Pribadi (UU PDP), PP No. 33 Tahun 2026 (berlaku efektif 16 Januari 2027), UU ITE
            beserta perubahannya (UU No. 1 Tahun 2024), serta PP No. 80 Tahun 2019 (PMSE). Dasar
            pemrosesan data kami meliputi persetujuan eksplisit Anda, pemenuhan perjanjian jual
            beli/sewa/servis, pemenuhan kewajiban hukum, dan kepentingan sah operasional seperti
            pencegahan penyalahgunaan.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            2. Data Pribadi yang Kami Kumpulkan
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong className="text-foreground">Akun &amp; Identitas:</strong> nama lengkap,
              alamat email, nomor telepon, dan nama instansi/perusahaan opsional untuk penawaran
              sewa korporat.
            </li>
            <li>
              <strong className="text-foreground">Alamat Pengantaran:</strong> nama dan telepon
              penerima, alamat lengkap (jalan, nomor, RT/RW, kelurahan, kecamatan, kab/kota,
              provinsi, kode pos, patokan), serta tautan Google Maps atau koordinat GPS perangkat
              opsional (hanya dengan izin browser Anda).
            </li>
            <li>
              <strong className="text-foreground">Transaksi &amp; Layanan:</strong> pesanan,
              permintaan penawaran (RFQ), riwayat tawar-menawar ongkir, bukti transfer pembayaran,
              nomor seri perangkat untuk cek garansi, foto tiket servis (metadata EXIF/GPS dihapus
              di server), dan pesan kontak.
            </li>
            <li>
              <strong className="text-foreground">Keamanan Sistem:</strong> hash alamat IP untuk
              pembatasan laju anti-bot dan catatan audit administratif.
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            3. Pihak Ketiga &amp; Lokasi Server
          </h2>
          <p>
            Kami tidak memperjualbelikan data pribadi Anda. Untuk menjalankan layanan secara aman,
            kami menggunakan penyedia infrastruktur berikut: <strong>Supabase</strong> (basis data
            PostgreSQL, autentikasi, dan penyimpanan berkas privat pada kawasan Asia-Pasifik/Singapura),
            <strong> Vercel</strong> (hosting aplikasi web), <strong>Cloudflare Turnstile</strong>{" "}
            (proteksi anti-bot), <strong>layanan email transaksional</strong> (relay Gmail Apps
            Script / Resend untuk notifikasi pesanan &amp; penawaran), serta{" "}
            <strong>WhatsApp</strong> (tautan click-to-chat yang hanya aktif bila Anda menekan
            tombol).
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            4. Penggunaan Cookie
          </h2>
          <p>
            Situs ini hanya menggunakan cookie fungsional yang diperlukan agar layanan berjalan:
            cookie sesi masuk dan cookie preferensi bahasa (<code>NEXT_LOCALE</code>). Kami tidak
            memasang cookie iklan atau pelacakan lintas situs pihak ketiga.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            5. Masa Simpan &amp; Keamanan Data
          </h2>
          <p>
            Data akun dan transaksi disimpan selama akun aktif atau selama diperlukan untuk
            memenuhi kewajiban pembukuan, garansi, dan peraturan perundang-undangan Indonesia.
            Seluruh foto unggahan pelanggan dibersihkan dari metadata EXIF/GPS di server, dan
            isolasi akses basis data ditegakkan dengan Row Level Security (RLS).
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            6. Hak Subjek Data &amp; Cara Mengajukannya
          </h2>
          <p>
            Sesuai UU PDP, Anda berhak mengakses, memperoleh salinan, memperbaiki, membatasi
            pemrosesan, menarik persetujuan, atau meminta penghapusan/anonimisasi data pribadi
            Anda. Pengguna yang telah masuk dapat mengajukan permintaan langsung melalui{" "}
            <Link href="/akun/privasi" className="font-semibold text-primary underline">
              Portal Privasi Akun (/akun/privasi)
            </Link>{" "}
            atau mengirim email ke{" "}
            <a
              href={`mailto:${settings.email}`}
              className="font-semibold text-primary underline"
            >
              {settings.email}
            </a>
            .
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            7. Pemberitahuan Insiden Data Pribadi
          </h2>
          <p>
            Apabila terjadi kegagalan pelindungan data pribadi yang berdampak pada data Anda, kami
            akan menyampaikan pemberitahuan tertulis kepada subjek data terdampak dan lembaga
            berwenang paling lambat 3×24 jam sesuai Pasal 46 UU PDP, mencakup rincian data yang
            terdampak, waktu kejadian, dan langkah penanganan.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            8. Kontak Pengendali Data
          </h2>
          <p>
            {businessName} · {settings.officeAddress} · Email:{" "}
            <a
              href={`mailto:${settings.email}`}
              className="font-semibold text-primary underline"
            >
              {settings.email}
            </a>{" "}
            · Telepon: {settings.phoneDisplay}.
          </p>
        </div>
      </section>
    </article>
  );
}
