/**
 * Konfigurasi klaim, angka kepercayaan, dan kontak V-com.
 * Catatan: item bertanda TODO harus diisi dengan data perusahaan nyata sebelum launch.
 */
export const SITE_CONFIG = {
  companyLegalName: "PT V-com Solusi Teknologi", // TODO: sesuaikan nama badan usaha resmi
  email: "halo@v-com.id", // TODO: sesuaikan email resmi perusahaan
  phoneDisplay: "+62 812-0000-0000", // TODO: sesuaikan nomor telepon kantor resmi
  officeAddress: "Jakarta Selatan, DKI Jakarta", // TODO: lengkapi alamat kantor lengkap
  operatingHours: "Senin – Jumat, 08.30 – 17.30 WIB", // TODO: sesuaikan jam operasional

  // Angka kepercayaan & jaminan layanan (TODO: verifikasi angka aktual sebelum launch)
  trustMetrics: [
    {
      id: "slaResponse",
      value: "1 Hari", // TODO: konfirmasi target SLA Jabodetabek
      isPlaceholder: true,
    },
    {
      id: "unitCapacity",
      value: "500+", // TODO: sesuaikan total kapasitas stok unit siap sewa
      isPlaceholder: true,
    },
    {
      id: "minRental",
      value: "1 Bulan", // TODO: sesuaikan minimal kontrak sewa korporat
      isPlaceholder: true,
    },
    {
      id: "invoiceSupport",
      value: "PO & Faktur", // Dukungan dokumen B2B resmi
      isPlaceholder: false,
    },
  ],
} as const;
