import {
  DEFAULT_DELIVERY_OPERATING_HOURS,
  DEFAULT_DROPOFF_OPERATING_HOURS,
  DEFAULT_OPERATING_HOURS,
} from "@/lib/operating-hours";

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
  // PLACEHOLDER: sesuaikan jam operasional resmi (pemilik akan mengonfirmasi)
  operatingHours: "Senin - Jumat, 08.30 - 17.30 WIB",
  operatingHoursSchedule: DEFAULT_OPERATING_HOURS,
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
  deliveryOperatingHours: "Senin - Sabtu, 09.00 - 18.00 WIB (Minggu libur)",
  deliveryOperatingHoursSchedule: DEFAULT_DELIVERY_OPERATING_HOURS,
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

  // PLACEHOLDER: konfigurasi layanan servis & garansi (wajib verifikasi tim operasional & legal sebelum launch)
  serviceConfig: {
    // PLACEHOLDER: estimasi waktu diagnosis & perbaikan
    diagnosisEta: "1–2 hari kerja",
    repairEta: "3–7 hari kerja (tergantung ketersediaan suku cadang)",
    // PLACEHOLDER: null = tampilkan "Biaya dikonfirmasi setelah diagnosis"
    diagnosisFeeDisplay: null as string | null,
    costNotice: "Biaya dikonfirmasi setelah diagnosis oleh teknisi V-com.",
    dropoffAddress: "Kebayoran Baru, Jakarta Selatan, DKI Jakarta",
    dropoffHours: "Senin - Sabtu, 09.00 - 17.30 WIB",
    dropoffHoursSchedule: DEFAULT_DROPOFF_OPERATING_HOURS,
  },

  // PLACEHOLDER: kebijakan & cakupan garansi (wajib verifikasi legal & vendor sebelum launch)
  warrantyConfig: {
    defaultDurationNote: "Masa garansi mengikuti ketentuan resmi unit (umumnya 1 tahun sejak tanggal pembelian/serah terima).",
    coverageItems: [
      "Kerusakan komponen perangkat keras akibat cacat produksi dalam pemakaian normal.",
      "Kegagalan fungsi motherboard, layar, penyimpanan, atau modul daya bukan akibat kelalaian.",
      "Dukungan diagnosis awal dan penanganan klaim oleh tim teknisi V-com.",
    ],
    exclusionItems: [
      "Kerusakan fisik akibat jatuh, benturan, tekanan berlebih, atau cairan.",
      "Kerusakan akibat modifikasi tidak resmi, perbaikan pihak ketiga, atau segel garansi rusak.",
      "Keausan alami komponen habis pakai (seperti degradasi kapasitas baterai) dan kehilangan data.",
    ],
  },

  // PLACEHOLDER: konfigurasi halaman Tentang & Legal (wajib tinjauan hukum sebelum launch)
  legalConfig: {
    // PLACEHOLDER: tanggal pembaruan dokumen legal terakhir
    lastUpdated: "Desember 2026",
    // PLACEHOLDER: kontak pengendali data pribadi (UU PDP)
    dataControllerEmail: "privasi@v-com.id",
    // PLACEHOLDER: besaran deposit & denda keterlambatan sewa korporat
    rentalDepositPlaceholder: "[PLACEHOLDER: sesuai kesepakatan kontrak/PO, mis. 0%–30%]",
    rentalLateFeePlaceholder: "[PLACEHOLDER: sesuai klausul perjanjian sewa resmi]",
    governingLaw: "Hukum Negara Republik Indonesia",
  },

  // PLACEHOLDER: set ke true HANYA setelah officeAddress & operatingHours diisi data nyata
  localBusinessSchemaReady: false,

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
