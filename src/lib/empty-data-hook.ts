/**
 * Hook uji FORCE_EMPTY_DATA (Fase 13 Bagian 1.2):
 * HANYA berlaku bila NODE_ENV !== "production" DAN VERCEL_ENV tidak ada.
 * Tidak pernah aktif di produksi atau Vercel Preview/Production.
 */
export function isForceEmptyDataEnabled(
  envInput: Record<string, string | undefined> = process.env
): boolean {
  if (envInput.NODE_ENV === "production") return false;
  if (envInput.VERCEL_ENV && envInput.VERCEL_ENV.trim().length > 0) return false;
  return envInput.FORCE_EMPTY_DATA === "1";
}
