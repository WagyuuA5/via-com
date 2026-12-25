import {
  DEFAULT_DELIVERY_OPERATING_HOURS,
  DEFAULT_DROPOFF_OPERATING_HOURS,
  DEFAULT_OPERATING_HOURS,
} from "@/lib/operating-hours";

import { REAL_STORE_PROFILE } from "@/lib/store-profile";

/**
 * Konfigurasi klaim, angka kepercayaan, dan kontak Via Computama.
 * Catatan: nilai kontak & alamat toko sudah nyata; nilai bertanda PLACEHOLDER
 * (badan usaha, NPWP, rekening bank, jam operasional terkonfirmasi, koordinat)
 * tetap wajib dilengkapi pemilik sebelum launch.
 */
export const SITE_CONFIG = {
  brandName: REAL_STORE_PROFILE.brandName,
  // PLACEHOLDER: ganti dengan nama badan usaha resmi bila sudah berbentuk PT/CV
  companyLegalName: "Via Computama",
  email: REAL_STORE_PROFILE.email,
  phoneDisplay: REAL_STORE_PROFILE.phoneDisplay,
  officeAddress: REAL_STORE_PROFILE.fullAddress,
  officeLatitude: null as number | null,
  officeLongitude: null as number | null,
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
    accountHolder: "Via Computama",
  },

  // PLACEHOLDER: badan usaha & NPWP pada invoice; alamat, email, telepon nyata
  invoiceSeller: {
    legalName: "Via Computama",
    npwp: null as string | null,
    address: REAL_STORE_PROFILE.fullAddress,
    email: REAL_STORE_PROFILE.email,
    phone: REAL_STORE_PROFILE.phoneDisplay,
  },

  // PLACEHOLDER: ringkasan kebijakan pengembalian pembelian B2C
  returnPolicySummary:
    "Pengajuan pengembalian/tukar unit cacat pabrik maksimal 7 hari sejak unit diterima dengan bukti video unboxing.",

  // PLACEHOLDER: koordinat gudang untuk peta pengantaran (verifikasi titik tepat di /admin/pengaturan)
  warehouseLocation: {
    name: "Operasional Via Computama",
    address: REAL_STORE_PROFILE.fullAddress,
    lat: -6.2442,
    lng: 106.7981,
  },

  // PLACEHOLDER: klaim & jam operasional pengantaran Jabodetabek
  deliveryPromise:
    "Pengantaran aman oleh armada internal Via Computama dengan pengecekan unit saat serah terima.",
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
    costNotice: "Biaya dikonfirmasi setelah diagnosis oleh teknisi Via Computama.",
    dropoffAddress: REAL_STORE_PROFILE.fullAddress,
    dropoffHours: "Senin - Sabtu, 09.00 - 17.30 WIB",
    dropoffHoursSchedule: DEFAULT_DROPOFF_OPERATING_HOURS,
  },

  // PLACEHOLDER: kebijakan & cakupan garansi (wajib verifikasi legal & vendor sebelum launch)
  warrantyConfig: {
    defaultDurationNote: "Masa garansi mengikuti ketentuan resmi unit (umumnya 1 tahun sejak tanggal pembelian/serah terima).",
    coverageItems: [
      "Kerusakan komponen perangkat keras akibat cacat produksi dalam pemakaian normal.",
      "Kegagalan fungsi motherboard, layar, penyimpanan, atau modul daya bukan akibat kelalaian.",
      "Dukungan diagnosis awal dan penanganan klaim oleh tim teknisi Via Computama.",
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
    // Kontak pengendali data pribadi (UU PDP) — memakai email toko resmi
    dataControllerEmail: REAL_STORE_PROFILE.email,
    // PLACEHOLDER: besaran deposit & denda keterlambatan sewa korporat
    rentalDepositPlaceholder: "[PLACEHOLDER: sesuai kesepakatan kontrak/PO, mis. 0%–30%]",
    rentalLateFeePlaceholder: "[PLACEHOLDER: sesuai klausul perjanjian sewa resmi]",
    governingLaw: "Hukum Negara Republik Indonesia",
  },

  // LocalBusiness JSON-LD aktif dengan alamat, telepon, email nyata (geo hanya bila koordinat diisi)
  localBusinessSchemaReady: true,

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
