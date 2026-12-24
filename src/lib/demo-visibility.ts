/**
 * Aturan data contoh (docs/DESIGN_SPEC.md Bagian 8.7 & Tahap 6A):
 * FAIL-CLOSED: data contoh TIDAK PERNAH tampil secara bawaan di hosting mana pun.
 * Hanya tampil bila SHOW_DEMO_DATA=1 disetel secara eksplisit DAN bukan produksi.
 */
export function isDemoAllowedInEnv(
  showDemoData: string | undefined = process.env.SHOW_DEMO_DATA,
  vercelEnv: string | undefined = process.env.VERCEL_ENV
): boolean {
  if (vercelEnv === "production") return false;
  return showDemoData === "1";
}

export function filterDemoRows<T extends { isDemo?: boolean }>(
  rows: T[],
  showDemoData: string | undefined = process.env.SHOW_DEMO_DATA,
  vercelEnv: string | undefined = process.env.VERCEL_ENV
): T[] {
  if (isDemoAllowedInEnv(showDemoData, vercelEnv)) return rows;
  return rows.filter((row) => !row.isDemo);
}
