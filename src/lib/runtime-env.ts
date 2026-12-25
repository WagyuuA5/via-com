/**
 * Deteksi lingkungan runtime yang netral terhadap penyedia hosting
 * (Netlify, Vercel, Cloudflare, Docker, VPS, dsb.) dengan perilaku fail-closed.
 */

export interface RuntimeEnvInput {
  APP_ENV?: string;
  CONTEXT?: string; // Netlify: "production" | "deploy-preview" | "branch-deploy" | "dev"
  NETLIFY?: string; // Netlify: "true"
  VERCEL_ENV?: string; // Vercel: "production" | "preview" | "development"
  VERCEL?: string; // Vercel: "1"
  NODE_ENV?: string;
  CI?: string;
}

/**
 * Mengembalikan true bila aplikasi berjalan di lingkungan produksi
 * pada hosting mana pun (fail-closed).
 */
export function isProductionRuntime(
  envInput: RuntimeEnvInput = process.env
): boolean {
  const appEnv = (envInput.APP_ENV ?? "").trim().toLowerCase();
  if (appEnv === "production") return true;
  if (appEnv === "preview" || appEnv === "development" || appEnv === "test") {
    return false;
  }

  const netlifyContext = (envInput.CONTEXT ?? "").trim().toLowerCase();
  if (netlifyContext === "production") return true;
  if (
    netlifyContext === "deploy-preview" ||
    netlifyContext === "branch-deploy" ||
    netlifyContext === "dev"
  ) {
    return false;
  }

  const vercelEnv = (envInput.VERCEL_ENV ?? "").trim().toLowerCase();
  if (vercelEnv === "production") return true;
  if (vercelEnv === "preview" || vercelEnv === "development") {
    return false;
  }

  // Fallback fail-closed untuk hosting generik (Docker, VPS, Node self-host, dsb.)
  return envInput.NODE_ENV === "production";
}

/**
 * Mengembalikan true bila berjalan di server hosting mana pun (produksi maupun preview).
 * Dipakai untuk mematikan hook uji lokal seperti FORCE_EMPTY_DATA di semua lingkungan ter-deploy.
 */
export function isDeployedHostRuntime(
  envInput: RuntimeEnvInput = process.env
): boolean {
  if (isProductionRuntime(envInput)) return true;
  if ((envInput.NETLIFY ?? "").trim().toLowerCase() === "true") return true;
  if ((envInput.CONTEXT ?? "").trim().length > 0) return true;
  if ((envInput.VERCEL ?? "").trim() === "1") return true;
  if ((envInput.VERCEL_ENV ?? "").trim().length > 0) return true;
  const appEnv = (envInput.APP_ENV ?? "").trim().toLowerCase();
  if (appEnv === "preview" || appEnv === "staging") return true;
  return false;
}
