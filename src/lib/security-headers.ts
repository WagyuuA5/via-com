/**
 * Pembangun header keamanan HTTP & robots.txt per host (publik vs admin).
 * - Host publik: CSP publik yang ada (tidak diubah), tanpa menyebut /admin di robots.txt.
 * - Host admin: CSP ketat khusus admin (tanpa OSM tile; Turnstile hanya di halaman auth admin),
 *   X-Robots-Tag: noindex, nofollow, Cache-Control: no-store, Referrer-Policy: no-referrer.
 */
import { isAdminAuthPath, type Surface } from "@/lib/surface";

const SUPABASE_ORIGIN = "https://xxygmrowmxiutzynbojl.supabase.co";
const SUPABASE_WSS = "wss://xxygmrowmxiutzynbojl.supabase.co";

export function buildPublicCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${SUPABASE_ORIGIN} https://*.tile.openstreetmap.org https://unpkg.com`,
    "font-src 'self' data:",
    `connect-src 'self' ${SUPABASE_ORIGIN} ${SUPABASE_WSS} https://challenges.cloudflare.com`,
    "frame-src 'self' https://challenges.cloudflare.com https://maps.google.com https://www.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function buildAdminCsp(pathname: string): string {
  const allowTurnstile = isAdminAuthPath(pathname);
  const cf = allowTurnstile ? " https://challenges.cloudflare.com" : "";

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${cf}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${SUPABASE_ORIGIN}`,
    "font-src 'self' data:",
    `connect-src 'self' ${SUPABASE_ORIGIN} ${SUPABASE_WSS}${cf}`,
    `frame-src 'self'${cf} https://maps.google.com https://www.google.com`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function buildSecurityHeaders(
  surface: Surface,
  pathname: string,
  isProd: boolean
): Record<string, string> {
  const hsts: Record<string, string> = isProd
    ? {
        "Strict-Transport-Security":
          "max-age=63072000; includeSubDomains; preload",
      }
    : {};

  if (surface === "admin") {
    return {
      "Content-Security-Policy": buildAdminCsp(pathname),
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store, max-age=0",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(), payment=()",
      ...hsts,
    };
  }

  return {
    "Content-Security-Policy": buildPublicCsp(),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), payment=()",
    "X-Frame-Options": "DENY",
    ...hsts,
  };
}

export function buildRobotsTxt(surface: Surface, siteUrl: string): string {
  if (surface === "admin") {
    return ["User-agent: *", "Disallow: /", ""].join("\n");
  }

  // Host publik: TIDAK menyebut /admin agar tidak membocorkan rute admin
  const cleanSiteUrl = siteUrl.replace(/\/+$/, "");
  const disallow = [
    "/akun",
    "/akun/",
    "/en/akun",
    "/en/akun/",
    "/checkout",
    "/checkout/",
    "/en/checkout",
    "/en/checkout/",
    "/keranjang",
    "/en/keranjang",
    "/api/",
    "/dev/",
    "/en/dev/",
    "/login",
    "/en/login",
    "/register",
    "/en/register",
    "/reset-password",
    "/en/reset-password",
    "/lupa-password",
    "/en/lupa-password",
  ];

  return [
    "User-agent: *",
    "Allow: /",
    ...disallow.map((p) => `Disallow: ${p}`),
    "",
    `Sitemap: ${cleanSiteUrl}/sitemap.xml`,
    "",
  ].join("\n");
}
