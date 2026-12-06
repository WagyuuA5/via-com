/**
 * Memetakan galat database PostgreSQL/Supabase menjadi pesan ramah Bahasa Indonesia untuk panel admin.
 */
export function mapAdminDbError(
  err: { code?: string; message?: string } | null | undefined,
  fallback = "Terjadi kesalahan saat menyimpan data."
): string {
  if (!err) return fallback;
  const code = err.code ?? "";
  const msg = err.message ?? "";

  if (code === "42501" || msg.toLowerCase().includes("forbidden")) {
    return "Akses ditolak. Pastikan akun admin aktif dan verifikasi MFA (AAL2) telah terpenuhi.";
  }
  if (code === "23505" || msg.toLowerCase().includes("duplicate key")) {
    if (msg.includes("slug")) {
      return "Slug sudah digunakan oleh item lain. Gunakan slug yang unik.";
    }
    if (msg.toLowerCase().includes("zona")) {
      return msg;
    }
    return "Data duplikat terdeteksi. Periksa kembali isian unik Anda.";
  }
  if (code === "23503") {
    return "Data masih direferensikan oleh entitas lain dan tidak dapat dihapus.";
  }
  if (code === "P0001" || code === "P0002") {
    return msg || fallback;
  }

  return msg || fallback;
}
