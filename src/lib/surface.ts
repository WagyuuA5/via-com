import { sanitizeRedirectPath } from "@/lib/security/safe-redirect";
import { isProductionRuntime, type RuntimeEnvInput } from "@/lib/runtime-env";

/**
 * Modul murni pemisahan permukaan (surface) host publik vs host admin (Fase 10D).
 * - Hanya membaca variabel lingkungan sisi SERVER (ADMIN_HOST, PUBLIC_HOST), BUKAN NEXT_PUBLIC_*.
 * - Nama host admin tidak pernah diekspos ke bundel publik.
 */

export type Surface = "public" | "admin" | "unknown-public";
export type AdminMode = "host" | "path";

export interface SurfaceEnv extends RuntimeEnvInput {
  ADMIN_HOST?: string;
  PUBLIC_HOST?: string;
  ALLOW_ADMIN_PATH_IN_PRODUCTION?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}

const VALID_HOST_SPEC_RE = /^[a-z0-9.-]+(?::[0-9]{1,5})?$/;

/**
 * Menormalkan nilai header Host (atau nilai env host):
 * - Tolak header kosong, spasi, koma (header ganda), slash, @, atau karakter ilegal.
 * - Huruf kecil, hapus trailing dot pada hostname, hapus port default (:80/:443).
 */
export function normalizeHostSpec(
  raw: string | null | undefined
): string | null {
  if (!raw || typeof raw !== "string") return null;
  // Tolak spasi/tab/newline/koma (header ganda atau berbahaya) sebelum trim
  if (/[\s,@/\\]/.test(raw)) return null;

  const lower = raw.toLowerCase();
  if (!VALID_HOST_SPEC_RE.test(lower)) return null;

  const parts = lower.split(":");
  if (parts.length > 2) return null;

  let hostname = parts[0] ?? "";
  const port = parts[1];

  // Hapus satu trailing dot (FQDN DNS valid, mis. "admin.v-com.id.")
  if (hostname.endsWith(".")) {
    hostname = hostname.slice(0, -1);
  }

  if (!hostname || hostname.startsWith(".") || hostname.includes("..")) {
    return null;
  }

  if (port !== undefined) {
    const portNum = Number(port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return null;
    }
    // Port default HTTP/HTTPS dinormalkan ke tanpa port
    if (portNum === 80 || portNum === 443) {
      return hostname;
    }
    return `${hostname}:${portNum}`;
  }

  return hostname;
}

export function getAdminMode(
  envInput: SurfaceEnv = process.env
): AdminMode {
  return normalizeHostSpec(envInput.ADMIN_HOST) ? "host" : "path";
}

export function isLocalSiteUrl(urlStr: string | undefined): boolean {
  if (!urlStr) return true;
  try {
    const parsed = new URL(urlStr);
    const h = parsed.hostname.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h.endsWith(".localhost");
  } catch {
    return true;
  }
}

export function isProductionRequiringAdminHost(
  envInput: SurfaceEnv = process.env
): boolean {
  const appEnv = (envInput.APP_ENV ?? "").trim().toLowerCase();
  const netlifyContext = (envInput.CONTEXT ?? "").trim().toLowerCase();
  if (
    appEnv === "production" ||
    netlifyContext === "production" ||
    envInput.VERCEL_ENV === "production"
  ) {
    return true;
  }
  if (
    isProductionRuntime(envInput) &&
    envInput.CI !== "true" &&
    !isLocalSiteUrl(envInput.NEXT_PUBLIC_SITE_URL)
  ) {
    return true;
  }
  return false;
}

export function isAdminPathExplicitlyAllowedInProduction(
  envInput: SurfaceEnv = process.env
): boolean {
  return (envInput.ALLOW_ADMIN_PATH_IN_PRODUCTION ?? "").trim() === "1";
}

/**
 * Gagal cepat (fail-fast) bila di produksi tetapi ADMIN_HOST kosong
 * TANPA penanda eksplisit ALLOW_ADMIN_PATH_IN_PRODUCTION=1.
 */
export function assertAdminHostInProduction(
  envInput: SurfaceEnv = process.env
): void {
  if (
    isProductionRequiringAdminHost(envInput) &&
    !normalizeHostSpec(envInput.ADMIN_HOST) &&
    !isAdminPathExplicitlyAllowedInProduction(envInput)
  ) {
    throw new Error(
      "Konfigurasi produksi tidak valid: ADMIN_HOST wajib diisi di produksi (mis. admin.v-com.id). Untuk mengizinkan mode path (/admin di host publik) secara sadar pada mode gratis, set ALLOW_ADMIN_PATH_IN_PRODUCTION=1."
    );
  }
}

/**
 * Menentukan permukaan permintaan HANYA dari header Host (bukan x-forwarded-host).
 */
export function resolveSurface(
  hostHeader: string | null | undefined,
  envInput: SurfaceEnv = process.env
): Surface {
  const adminHost = normalizeHostSpec(envInput.ADMIN_HOST);
  const publicHost = normalizeHostSpec(envInput.PUBLIC_HOST);
  const reqHost = normalizeHostSpec(hostHeader);

  if (!reqHost) {
    return "unknown-public";
  }

  // Mode host: ADMIN_HOST aktif
  if (adminHost) {
    if (reqHost === adminHost) {
      return "admin";
    }
    if (publicHost && reqHost === publicHost) {
      return "public";
    }
    return "unknown-public";
  }

  // Mode path (ADMIN_HOST kosong): semua host valid dianggap public (atau unknown-public jika PUBLIC_HOST diset berbeda)
  if (publicHost && reqHost !== publicHost) {
    return "unknown-public";
  }
  return "public";
}

const INTERNAL_ADMIN_PREFIX = "/admin";

/**
 * Satu-satunya sumber bentuk URL relatif panel admin.
 * - Mode "host": "/produk" (akar "/")
 * - Mode "path": "/admin/produk" (akar "/admin")
 */
export function adminPath(
  subPath = "/",
  mode: AdminMode = getAdminMode()
): string {
  const raw = (subPath || "/").trim();
  // Pisahkan query string / hash jika ada
  const match = /^([^?#]*)(.*)$/.exec(raw);
  const pathPart = match?.[1] || "/";
  const suffix = match?.[2] || "";

  let clean = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  if (clean === INTERNAL_ADMIN_PREFIX) {
    clean = "/";
  } else if (clean.startsWith(`${INTERNAL_ADMIN_PREFIX}/`)) {
    clean = clean.slice(INTERNAL_ADMIN_PREFIX.length);
  }

  if (mode === "host") {
    return `${clean || "/"}${suffix}`;
  }

  return clean === "/"
    ? `${INTERNAL_ADMIN_PREFIX}${suffix}`
    : `${INTERNAL_ADMIN_PREFIX}${clean}${suffix}`;
}

export function adminOrigin(envInput: SurfaceEnv = process.env): string {
  const adminHost = normalizeHostSpec(envInput.ADMIN_HOST);
  if (adminHost) {
    const isLocal =
      adminHost.startsWith("localhost") ||
      adminHost.startsWith("127.0.0.1") ||
      adminHost.includes(".localhost");
    return `${isLocal ? "http" : "https"}://${adminHost}`;
  }
  return (envInput.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
}

/**
 * Membangun URL absolut untuk panel admin (mis. untuk email staf & redirectTo auth).
 */
export function adminUrl(
  subPath = "/",
  envInput: SurfaceEnv = process.env
): string {
  const mode = getAdminMode(envInput);
  return `${adminOrigin(envInput)}${adminPath(subPath, mode)}`;
}

/**
 * Membangun URL absolut untuk host publik (mis. untuk redirectTo auth publik).
 */
export function publicUrl(
  subPath = "/",
  envInput: SurfaceEnv = process.env
): string {
  const pubHost = normalizeHostSpec(envInput.PUBLIC_HOST);
  const clean = subPath.startsWith("/") ? subPath : `/${subPath}`;
  if (pubHost) {
    const isLocal =
      pubHost.startsWith("localhost") ||
      pubHost.startsWith("127.0.0.1") ||
      pubHost.includes(".localhost");
    const proto = isLocal ? "http" : "https";
    return `${proto}://${pubHost}${clean}`;
  }
  const base = (envInput.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  return `${base}${clean}`;
}

/**
 * Mendeteksi percobaan akses jalur admin pada host publik (termasuk huruf besar,
 * trailing slash, double slash, percent-encoding /%61dmin, dan /en/admin).
 */
export function isPublicAdminPathAttempt(rawPathname: string): boolean {
  let decoded = rawPathname;
  for (let i = 0; i < 2; i += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  const normalized = decoded.replace(/\/+/g, "/").toLowerCase();
  return (
    normalized === "/admin" ||
    normalized.startsWith("/admin/") ||
    normalized === "/admin-auth" ||
    normalized.startsWith("/admin-auth/") ||
    normalized === "/en/admin" ||
    normalized.startsWith("/en/admin/") ||
    normalized === "/id/admin" ||
    normalized.startsWith("/id/admin/")
  );
}

/**
 * Daftar segmen rute panel admin yang sah pada host admin (setelah rewrite ke /admin/...).
 */
export const ADMIN_HOST_ROUTES = [
  "blog",
  "daftar",
  "email",
  "garansi",
  "kategori",
  "keamanan",
  "konten",
  "laporan",
  "log-audit",
  "login",
  "lupa-password",
  "peluncuran",
  "pengantaran",
  "pengaturan",
  "pengguna",
  "pesan",
  "pesanan",
  "privasi",
  "produk",
  "reset-password",
  "rfq",
  "servis",
  "sistem",
] as const;

export function sanitizeAdminNextPath(
  nextPath?: string | null,
  envInput: SurfaceEnv = process.env
): string {
  const mode = getAdminMode(envInput);
  const fallback = adminPath("/", mode);
  const safe = sanitizeRedirectPath(nextPath ?? undefined, fallback);
  if (mode === "host" && (safe === "/admin" || safe.startsWith("/admin/"))) {
    return adminPath(safe, "host");
  }
  return safe;
}

export const ADMIN_AUTH_PATHS = new Set<string>([
  "/daftar",
  "/login",
  "/lupa-password",
  "/reset-password",
]);

export function isAdminAuthPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (ADMIN_AUTH_PATHS.has(clean)) return true;
  if (clean.startsWith(`${INTERNAL_ADMIN_PREFIX}/`)) {
    return ADMIN_AUTH_PATHS.has(clean.slice(INTERNAL_ADMIN_PREFIX.length));
  }
  return false;
}

const UUID_SEG_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXACT_ADMIN_ROUTES = new Set<string>([
  "/",
  "/blog",
  "/blog/baru",
  "/daftar",
  "/email",
  "/garansi",
  "/kategori",
  "/keamanan",
  "/konten",
  "/laporan",
  "/log-audit",
  "/login",
  "/lupa-password",
  "/peluncuran",
  "/pengantaran",
  "/pengantaran/cetak",
  "/pengaturan",
  "/pengguna",
  "/pesan",
  "/pesanan",
  "/privasi",
  "/produk",
  "/produk/baru",
  "/reset-password",
  "/rfq",
  "/servis",
  "/sistem/berkas",
]);

export function isAllowedAdminHostAppPath(pathname: string): boolean {
  const clean = (pathname.replace(/\/+/g, "/").replace(/\/+$/, "") || "/").toLowerCase();
  if (EXACT_ADMIN_ROUTES.has(clean)) return true;

  const segs = clean.slice(1).split("/");
  // /blog/<uuid>, /produk/<uuid>, /produk/<uuid>/stok, /rfq/<uuid>, /rfq/<uuid>/penawaran,
  // /pesanan/<uuid>, /pesanan/<uuid>/surat-jalan, /servis/<uuid>, /servis/<uuid>/tanda-terima, /pengguna/<uuid>
  if (segs.length === 2 && UUID_SEG_RE.test(segs[1] ?? "")) {
    return (
      segs[0] === "blog" ||
      segs[0] === "produk" ||
      segs[0] === "rfq" ||
      segs[0] === "pesanan" ||
      segs[0] === "servis" ||
      segs[0] === "pengguna"
    );
  }
  if (segs.length === 3 && UUID_SEG_RE.test(segs[1] ?? "")) {
    return (
      (segs[0] === "produk" && segs[2] === "stok") ||
      (segs[0] === "rfq" && segs[2] === "penawaran") ||
      (segs[0] === "pesanan" && segs[2] === "surat-jalan") ||
      (segs[0] === "servis" && segs[2] === "tanda-terima")
    );
  }
  return false;
}

export function isAdminHostPassthroughPath(pathname: string): boolean {
  return (
    pathname === "/api/health" ||
    pathname === "/api/auth/admin-callback" ||
    pathname === "/robots.txt" ||
    pathname === "/icon" ||
    pathname === "/manifest.webmanifest"
  );
}
