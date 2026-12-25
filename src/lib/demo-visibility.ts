import { isProductionRuntime, type RuntimeEnvInput } from "@/lib/runtime-env";

export interface DemoEnvInput extends RuntimeEnvInput {
  SHOW_DEMO_DATA?: string;
}

/**
 * Aturan data contoh (docs/DESIGN_SPEC.md Bagian 8.7 & Fase 17):
 * FAIL-CLOSED di hosting mana pun (Netlify, Vercel, VPS, lokal):
 * Data contoh TIDAK PERNAH tampil secara bawaan.
 * Hanya tampil bila SHOW_DEMO_DATA=1 disetel eksplisit DAN bukan produksi.
 */
export function isDemoAllowedInEnv(
  envInput: DemoEnvInput = process.env
): boolean {
  if (isProductionRuntime(envInput)) return false;
  return envInput.SHOW_DEMO_DATA === "1";
}

export function filterDemoRows<T extends { isDemo?: boolean }>(
  rows: T[],
  envInput: DemoEnvInput = process.env
): T[] {
  if (isDemoAllowedInEnv(envInput)) return rows;
  return rows.filter((row) => !row.isDemo);
}
