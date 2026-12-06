/**
 * Konfigurasi klaim, angka kepercayaan, dan kontak V-com.
 * Catatan: semua nilai bertanda PLACEHOLDER wajib diganti data nyata sebelum launch.
 */
export const SITE_CONFIG = {
  // PLACEHOLDER: ganti dengan nama badan usaha resmi
  companyLegalName: "PT V-com Solusi Teknologi",
  // PLACEHOLDER: ganti dengan email resmi perusahaan
  email: "halo@v-com.id",
  // PLACEHOLDER: ganti dengan nomor telepon kantor resmi
  phoneDisplay: "+62 812-0000-0000",
  // PLACEHOLDER: ganti dengan alamat kantor lengkap
  officeAddress: "Jakarta Selatan, DKI Jakarta",
  // PLACEHOLDER: sesuaikan jam operasional resmi
  operatingHours: "Senin – Jumat, 08.30 – 17.30 WIB",
  // PLACEHOLDER: sesuaikan estimasi waktu respons penawaran RFQ korporat
  rfqResponseEta: "1×24 jam kerja",

  // PLACEHOLDER: null = tidak menampilkan klaim pajak; true = sudah termasuk PPN; false = belum termasuk PPN
  pricesIncludeTax: null as boolean | null,

  // PLACEHOLDER: ganti dengan rekening bank resmi perusahaan untuk transfer manual
  bankTransfer: {
    bankName: "Bank BCA",
    accountNumber: "0000-000-000",
    accountHolder: "PT V-com Solusi Teknologi",
  },

  // PLACEHOLDER: data penjual pada halaman invoice siap cetak
  invoiceSeller: {
    legalName: "PT V-com Solusi Teknologi",
    npwp: null as string | null,
    address: "Jakarta Selatan, DKI Jakarta",
    email: "halo@v-com.id",
    phone: "+62 812-0000-0000",
  },

  // PLACEHOLDER: ringkasan kebijakan pengembalian pembelian B2C
  returnPolicySummary:
    "Pengajuan pengembalian/tukar unit cacat pabrik maksimal 7 hari sejak unit diterima dengan bukti video unboxing.",

  // Angka kepercayaan & jaminan layanan (PLACEHOLDER: verifikasi angka aktual sebelum launch)
  trustMetrics: [
    {
      id: "slaResponse",
      // PLACEHOLDER: konfirmasi target SLA Jabodetabek
      value: "1 Hari",
      isPlaceholder: true,
    },
    {
      id: "unitCapacity",
      // PLACEHOLDER: sesuaikan total kapasitas stok unit siap sewa
      value: "500+",
      isPlaceholder: true,
    },
    {
      id: "minRental",
      // PLACEHOLDER: sesuaikan minimal kontrak sewa korporat
      value: "1 Bulan",
      isPlaceholder: true,
    },
    {
      id: "invoiceSupport",
      value: "PO & Faktur",
      isPlaceholder: false,
    },
  ],
} as const;
