/**
 * Aturan data contoh (docs/DESIGN_SPEC.md Bagian 8.7):
 * Data bertanda is_demo = true tampil di lokal & preview,
 * dan TIDAK PERNAH tampil di produksi (VERCEL_ENV === "production").
 */
export function isDemoAllowedInEnv(
  vercelEnv: string | undefined = process.env.VERCEL_ENV
): boolean {
  return vercelEnv !== "production";
}

export function filterDemoRows<T extends { isDemo?: boolean }>(
  rows: T[],
  vercelEnv: string | undefined = process.env.VERCEL_ENV
): T[] {
  if (isDemoAllowedInEnv(vercelEnv)) return rows;
  return rows.filter((row) => !row.isDemo);
}
