import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { buildPageAlternates } from "@/features/seo/alternates";
import { getPublicSiteSettings } from "@/lib/public-settings";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isEn = locale === "en";
  return {
    title: isEn ? "Terms & Conditions" : "Syarat & Ketentuan",
    description: isEn
      ? "Terms & Conditions for purchasing, corporate rental, nationwide shipping negotiation, warranty, and consumer protection at Via Computama."
      : "Syarat & Ketentuan pembelian, sewa korporat, negosiasi ongkir seluruh Indonesia, garansi, dan perlindungan konsumen di Via Computama.",
    alternates: buildPageAlternates("/syarat-ketentuan", locale),
  };
}

export default async function SyaratKetentuanPage() {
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
          <p className="vcom-eyebrow">
            UU 8/1999 · UU ITE · PP 80/2019 · Permendag 19/2026
          </p>
          <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
            Terms &amp; Conditions
          </h1>
          <p className="text-sm text-muted-foreground">
            Merchant: <strong className="text-foreground">{businessName}</strong>
            {settings.nib ? ` · NIB: ${settings.nib}` : ""}
            {settings.responsiblePerson
              ? ` · Person in Charge: ${settings.responsiblePerson}`
              : ""}
          </p>
        </header>

        <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              1. General Provisions &amp; Merchant Identity
            </h2>
            <p>
              These Terms &amp; Conditions govern purchases, corporate rentals, technical services,
              and website usage at {businessName} ({settings.officeAddress}), subject to Indonesian
              Consumer Protection Law No. 8/1999, ITE Law (as amended by Law No. 1/2024), PP
              80/2019 on Electronic Commerce, and Permendag 19/2026. Nothing in these terms limits
              or waives any statutory rights granted to consumers under Indonesian law.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              2. Orders &amp; Corporate Rental (RFQ)
            </h2>
            <p>
              Product specifications, availability, and unit prices are displayed transparently in
              Indonesian Rupiah (IDR). Corporate rental requests submitted via the RFQ wizard
              receive an official written quote detailing unit quantities, rental duration,
              delivery schedule, and deposit/payment terms before any binding commitment.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              3. Nationwide Manual Shipping, Appeals &amp; Stock Reservation
            </h2>
            <p>
              We ship across all 38 provinces of Indonesia. There are no automated shipping fee
              estimates. After you submit an order with your complete destination address, our
              admin calculates and sends an official shipping quote (fee, courier, estimated
              delivery time, and validity period). You may <strong>approve</strong> the quote,
              submit an <strong>appeal</strong> with your reason and proposed fee (up to 3 times),
              or <strong>cancel</strong> the order. Payment is only unlocked — and the 24-hour
              payment window only starts — after you explicitly approve the shipping fee. Sale
              stock is temporarily reserved while awaiting shipping confirmation and is released
              automatically if the order is cancelled or expires.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              4. Cancellation &amp; Refunds
            </h2>
            <p>
              You may cancel an unpaid order at any time before payment verification, including
              during shipping negotiation, with zero penalty. If a paid order cannot be fulfilled
              due to stock discrepancy or verified defect upon handover, you are entitled to a full
              refund or unit replacement in accordance with Law No. 8/1999.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              5. Warranty &amp; Technical Service
            </h2>
            <p>
              Hardware warranty coverage, claim procedures, and return windows are detailed in our{" "}
              <Link
                href="/kebijakan-retur-garansi"
                className="font-semibold text-primary underline"
              >
                Return &amp; Warranty Policy
              </Link>
              . Device warranty status can be verified anytime using your serial number at{" "}
              <Link href="/garansi" className="font-semibold text-primary underline">
                /garansi
              </Link>
              .
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              6. Consumer Complaints &amp; Dispute Resolution
            </h2>
            <p>
              For complaints or support, please contact {businessName} via{" "}
              <a
                href={`mailto:${settings.email}`}
                className="font-semibold text-primary underline"
              >
                {settings.email}
              </a>{" "}
              or {settings.phoneDisplay}. Consumers may also submit complaints through the official
              channel of the Directorate General of Consumer Protection and Trade Compliance
              (Ditjen PKTN), Ministry of Trade of the Republic of Indonesia (WhatsApp Ditjen PKTN:
              +62 853-1111-1010 / layanan.konsumen@kemendag.go.id). Any unresolved dispute shall
              first be settled amicably and, if necessary, through the Consumer Dispute Settlement
              Agency (BPSK) or competent courts in the Republic of Indonesia.
            </p>
          </div>
        </section>
      </article>
    );
  }

  return (
    <article className="vcom-container max-w-4xl space-y-8 py-8 sm:py-12">
      <header className="space-y-2 border-b border-border pb-6">
        <p className="vcom-eyebrow">
          UU 8/1999 · UU ITE · PP 80/2019 · Permendag 19/2026
        </p>
        <h1 className="vcom-h1 font-bold tracking-tight text-foreground">
          Syarat &amp; Ketentuan
        </h1>
        <p className="text-sm text-muted-foreground">
          Pelaku Usaha: <strong className="text-foreground">{businessName}</strong>
          {settings.nib ? ` · NIB: ${settings.nib}` : ""}
          {settings.responsiblePerson
            ? ` · Penanggung Jawab: ${settings.responsiblePerson}`
            : ""}
        </p>
      </header>

      <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            1. Ketentuan Umum &amp; Identitas Pelaku Usaha
          </h2>
          <p>
            Syarat &amp; Ketentuan ini mengatur transaksi pembelian, penyewaan korporat, layanan
            servis, dan penggunaan situs web {businessName} ({settings.officeAddress}) berdasarkan
            UU No. 8 Tahun 1999 tentang Perlindungan Konsumen, UU ITE beserta perubahannya (UU No.
            1 Tahun 2024), PP No. 80 Tahun 2019 tentang PMSE, dan Permendag No. 19 Tahun 2026.
            Tidak ada klausul dalam dokumen ini yang menghapus, mengurangi, atau mengalihkan hak
            konsumen yang dijamin oleh peraturan perundang-undangan Republik Indonesia.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            2. Pesanan Pembelian &amp; Sewa Korporat (RFQ)
          </h2>
          <p>
            Spesifikasi perangkat, ketersediaan, dan harga unit ditampilkan dalam mata uang Rupiah
            (IDR). Untuk kebutuhan sewa korporat melalui formulir penawaran (RFQ), admin akan
            mengirimkan penawaran tertulis resmi mengenai jumlah unit, durasi, jadwal kirim, dan
            ketentuan pembayaran sebelum transaksi mengikat.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            3. Pengantaran Seluruh Indonesia, Negosiasi Ongkir &amp; Reservasi Stok
          </h2>
          <p>
            Kami melayani pengantaran ke seluruh 38 provinsi di Indonesia tanpa perhitungan ongkir
            otomatis maupun estimasi angka otomatis. Setelah pesanan masuk dengan alamat lengkap,
            admin menetapkan penawaran ongkir resmi (besaran biaya, kurir, estimasi waktu tiba,
            dan masa berlaku). Pelanggan berhak <strong>menyetujui</strong> ongkir,{" "}
            <strong>mengajukan banding</strong> (dengan alasan dan harga usulan, maksimal 3 kali),
            atau <strong>membatalkan</strong> pesanan. Pembayaran hanya terbuka dan batas waktu
            bayar (24 jam) baru mulai berjalan setelah ongkir disetujui pelanggan. Selama menunggu
            persetujuan ongkir, stok jual direservasi sementara agar tidak terjual ganda dan
            dikembalikan otomatis bila pesanan dibatalkan atau kedaluwarsa.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            4. Pembatalan &amp; Pengembalian Dana
          </h2>
          <p>
            Pelanggan dapat membatalkan pesanan yang belum dibayar kapan saja, termasuk pada tahap
            negosiasi ongkir, tanpa biaya penalti. Apabila pesanan yang telah dibayar tidak dapat
            dipenuhi karena kendala stok atau unit mengalami cacat terverifikasi saat serah terima,
            pelanggan berhak atas pengembalian dana penuh atau penggantian unit sesuai UU No. 8
            Tahun 1999.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            5. Garansi &amp; Layanan Servis
          </h2>
          <p>
            Cakupan garansi perangkat keras, tata cara klaim, dan ketentuan retur tercantum pada{" "}
            <Link
              href="/kebijakan-retur-garansi"
              className="font-semibold text-primary underline"
            >
              Kebijakan Retur &amp; Garansi
            </Link>
            . Status garansi aktif dapat diperiksa kapan saja berdasarkan nomor seri di{" "}
            <Link href="/garansi" className="font-semibold text-primary underline">
              /garansi
            </Link>
            .
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            6. Layanan Pengaduan Konsumen &amp; Penyelesaian Sengketa
          </h2>
          <p>
            Pengaduan konsumen dapat disampaikan langsung ke {businessName} melalui email{" "}
            <a
              href={`mailto:${settings.email}`}
              className="font-semibold text-primary underline"
            >
              {settings.email}
            </a>{" "}
            atau telepon {settings.phoneDisplay}. Konsumen juga berhak menyampaikan pengaduan
            melalui kanal resmi <strong>Direktorat Jenderal Perlindungan Konsumen dan Tertib Niaga
            (Ditjen PKTN) Kementerian Perdagangan RI</strong> (WhatsApp Ditjen PKTN: +62
            853-1111-1010 / layanan.konsumen@kemendag.go.id). Sengketa yang timbul akan
            diupayakan penyelesaian secara musyawarah, dan bila belum tercapai dapat diselesaikan
            melalui Badan Penyelesaian Sengketa Konsumen (BPSK) atau pengadilan yang berwenang di
            Republik Indonesia.
          </p>
        </div>
      </section>
    </article>
  );
}
