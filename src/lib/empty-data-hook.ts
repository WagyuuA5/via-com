import { isDeployedHostRuntime, type RuntimeEnvInput } from "@/lib/runtime-env";

export interface EmptyDataEnvInput extends RuntimeEnvInput {
  FORCE_EMPTY_DATA?: string;
}

/**
 * Hook uji FORCE_EMPTY_DATA (Fase 13 Bagian 1.2 & Fase 17):
 * HANYA berlaku di lokal/pengembangan (NODE_ENV !== "production" dan bukan
 * lingkungan ter-deploy di Netlify/Vercel/hosting mana pun).
 */
export function isForceEmptyDataEnabled(
  envInput: EmptyDataEnvInput = process.env
): boolean {
  if (envInput.NODE_ENV === "production") return false;
  if (isDeployedHostRuntime(envInput)) return false;
  return envInput.FORCE_EMPTY_DATA === "1";
}
