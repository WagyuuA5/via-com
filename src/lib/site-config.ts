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

  // PLACEHOLDER: lokasi gudang / titik kirim utama V-com untuk peta pengantaran Jabodetabek
  warehouseLocation: {
    name: "Gudang & Operasional V-com",
    address: "Kebayoran Baru, Jakarta Selatan, DKI Jakarta",
    lat: -6.2442,
    lng: 106.7981,
  },

  // PLACEHOLDER: klaim & jam operasional pengantaran Jabodetabek
  deliveryPromise:
    "Pengantaran aman oleh armada internal V-com dengan pengecekan unit saat serah terima.",
  deliveryOperatingHours: "Senin – Sabtu, 09.00 – 18.00 WIB (Minggu libur)",
  // Hari libur pengantaran (0 = Minggu, cocok dengan validasi DB EXTRACT(DOW) = 0)
  deliveryClosedDays: [0] as readonly number[],
  // PLACEHOLDER: slot preferensi waktu pengantaran (bersifat preferensi, menunggu konfirmasi tim)
  deliveryWindows: [
    { id: "pagi" as const, labelId: "Pagi", labelEn: "Morning", hours: "09.00 – 12.00 WIB" },
    { id: "siang" as const, labelId: "Siang", labelEn: "Midday", hours: "12.00 – 15.00 WIB" },
    { id: "sore" as const, labelId: "Sore", labelEn: "Afternoon", hours: "15.00 – 18.00 WIB" },
  ] as const,

  // PLACEHOLDER: ganti tile OSM publik dengan penyedia tile berbayar/self-host sebelum trafik produksi
  osmTileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  osmAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',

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
