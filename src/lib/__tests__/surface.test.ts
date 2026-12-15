import { describe, expect, it, vi } from "vitest";
import {
  adminPath,
  adminUrl,
  assertAdminHostInProduction,
  getAdminMode,
  isAllowedAdminHostAppPath,
  isPublicAdminPathAttempt,
  resolveSurface,
  sanitizeAdminNextPath,
} from "@/lib/surface";
import {
  buildAdminCsp,
  buildPublicCsp,
  buildRobotsTxt,
  buildSecurityHeaders,
} from "@/lib/security-headers";
import { toHostOnlyCookieOptions } from "@/lib/supabase/middleware";

const { revalidatePathMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

import { revalidateAdminPath } from "@/features/admin/revalidate";

describe("src/lib/surface.ts (10D-A)", () => {
  const hostEnv = {
    ADMIN_HOST: "admin.v-com.id",
    PUBLIC_HOST: "v-com.id",
    NEXT_PUBLIC_SITE_URL: "https://v-com.id",
  };

  it("resolveSurface: host admin sama persis -> 'admin'", () => {
    expect(resolveSurface("admin.v-com.id", hostEnv)).toBe("admin");
  });

  it("resolveSurface: kapitalisasi berbeda (ADMIN.V-COM.ID) -> 'admin'", () => {
    expect(resolveSurface("ADMIN.V-COM.ID", hostEnv)).toBe("admin");
  });

  it("resolveSurface: trailing dot FQDN (admin.v-com.id.) -> 'admin'", () => {
    expect(resolveSurface("admin.v-com.id.", hostEnv)).toBe("admin");
  });

  it("resolveSurface: port default :443 cocok, port berbeda :8080 ditolak ('unknown-public')", () => {
    expect(resolveSurface("admin.v-com.id:443", hostEnv)).toBe("admin");
    expect(resolveSurface("admin.v-com.id:8080", hostEnv)).toBe("unknown-public");
    expect(
      resolveSurface("admin.localhost:3005", {
        ADMIN_HOST: "admin.localhost:3000",
        PUBLIC_HOST: "localhost:3000",
      })
    ).toBe("unknown-public");
  });

  it("resolveSurface: host publik cocok -> 'public', subdomain tak dikenal -> 'unknown-public'", () => {
    expect(resolveSurface("v-com.id", hostEnv)).toBe("public");
    expect(resolveSurface("evil.v-com.id", hostEnv)).toBe("unknown-public");
    expect(resolveSurface("vcom-preview.vercel.app", hostEnv)).toBe("unknown-public");
  });

  it("resolveSurface: header kosong atau ganda/berbahaya -> 'unknown-public'", () => {
    expect(resolveSurface(null, hostEnv)).toBe("unknown-public");
    expect(resolveSurface("", hostEnv)).toBe("unknown-public");
    expect(resolveSurface("admin.v-com.id, v-com.id", hostEnv)).toBe("unknown-public");
    expect(resolveSurface("admin.v-com.id evil.com", hostEnv)).toBe("unknown-public");
    expect(resolveSurface("admin@v-com.id", hostEnv)).toBe("unknown-public");
  });

  it("mode path (ADMIN_HOST kosong) vs mode host (ADMIN_HOST terisi)", () => {
    expect(getAdminMode({})).toBe("path");
    expect(getAdminMode(hostEnv)).toBe("host");
    expect(adminPath("/", "host")).toBe("/");
    expect(adminPath("/produk", "host")).toBe("/produk");
    expect(adminPath("/admin/produk", "host")).toBe("/produk");
    expect(adminPath("/", "path")).toBe("/admin");
    expect(adminPath("/produk", "path")).toBe("/admin/produk");
    expect(adminUrl("/rfq/123", hostEnv)).toBe("https://admin.v-com.id/rfq/123");
    expect(adminUrl("/rfq/123", { NEXT_PUBLIC_SITE_URL: "https://v-com.id" })).toBe(
      "https://v-com.id/admin/rfq/123"
    );
  });

  it("assertAdminHostInProduction: gagal di produksi bila ADMIN_HOST kosong", () => {
    expect(() =>
      assertAdminHostInProduction({ VERCEL_ENV: "production" })
    ).toThrow(/ADMIN_HOST/);

    expect(() =>
      assertAdminHostInProduction({
        NODE_ENV: "production",
        NEXT_PUBLIC_SITE_URL: "https://v-com.id",
      })
    ).toThrow(/ADMIN_HOST/);

    expect(() =>
      assertAdminHostInProduction({
        VERCEL_ENV: "production",
        ADMIN_HOST: "admin.v-com.id",
      })
    ).not.toThrow();

    expect(() =>
      assertAdminHostInProduction({
        NODE_ENV: "production",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      })
    ).not.toThrow();
  });

  it("isPublicAdminPathAttempt menangkap varian /admin, /en/admin, /ADMIN, //admin, /%61dmin", () => {
    expect(isPublicAdminPathAttempt("/admin")).toBe(true);
    expect(isPublicAdminPathAttempt("/admin/produk")).toBe(true);
    expect(isPublicAdminPathAttempt("/en/admin")).toBe(true);
    expect(isPublicAdminPathAttempt("/ADMIN")).toBe(true);
    expect(isPublicAdminPathAttempt("//admin")).toBe(true);
    expect(isPublicAdminPathAttempt("/%61dmin")).toBe(true);
    expect(isPublicAdminPathAttempt("/admin-auth/login")).toBe(true);
    expect(isPublicAdminPathAttempt("/sewa")).toBe(false);
  });

  it("isAllowedAdminHostAppPath menolak /sewa, /en, /blog/x dan mengizinkan rute admin sah", () => {
    expect(isAllowedAdminHostAppPath("/")).toBe(true);
    expect(isAllowedAdminHostAppPath("/produk")).toBe(true);
    expect(isAllowedAdminHostAppPath("/blog")).toBe(true);
    expect(isAllowedAdminHostAppPath("/blog/baru")).toBe(true);
    expect(
      isAllowedAdminHostAppPath("/blog/11111111-1111-4111-8111-111111111111")
    ).toBe(true);
    expect(isAllowedAdminHostAppPath("/blog/x")).toBe(false);
    expect(isAllowedAdminHostAppPath("/sewa")).toBe(false);
    expect(isAllowedAdminHostAppPath("/en")).toBe(false);
  });
});

describe("Security headers, robots.txt, host-only cookies & revalidateAdminPath (10D-C/E)", () => {
  it("header per host: admin CSP tanpa OSM, Turnstile hanya di auth, noindex/no-store/no-referrer", () => {
    const dashHeaders = buildSecurityHeaders("admin", "/produk", true);
    expect(dashHeaders["X-Robots-Tag"]).toBe("noindex, nofollow");
    expect(dashHeaders["Cache-Control"]).toBe("no-store, max-age=0");
    expect(dashHeaders["Referrer-Policy"]).toBe("no-referrer");
    expect(dashHeaders["X-Frame-Options"]).toBe("DENY");
    expect(dashHeaders["Content-Security-Policy"]).not.toContain("openstreetmap");
    expect(dashHeaders["Content-Security-Policy"]).not.toContain("challenges.cloudflare.com");

    const loginCsp = buildAdminCsp("/login");
    expect(loginCsp).toContain("challenges.cloudflare.com");
    expect(loginCsp).not.toContain("openstreetmap");

    const pubHeaders = buildSecurityHeaders("public", "/sewa", true);
    expect(pubHeaders["X-Robots-Tag"]).toBeUndefined();
    expect(pubHeaders["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(buildPublicCsp()).toContain("openstreetmap");
  });

  it("robots.txt per host: admin Disallow /, publik tanpa penyebutan /admin", () => {
    const adminRobots = buildRobotsTxt("admin", "https://v-com.id");
    expect(adminRobots).toBe("User-agent: *\nDisallow: /\n");

    const publicRobots = buildRobotsTxt("public", "https://v-com.id");
    expect(publicRobots).not.toContain("/admin");
    expect(publicRobots).toContain("Disallow: /api/");
    expect(publicRobots).toContain("Sitemap: https://v-com.id/sitemap.xml");
  });

  it("toHostOnlyCookieOptions selalu menghapus atribut domain agar sesi tidak dibagi antar host", () => {
    const opts = toHostOnlyCookieOptions({
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      domain: ".v-com.id",
    });
    expect(opts.domain).toBeUndefined();
    expect(opts.httpOnly).toBe(true);
    expect(opts.path).toBe("/");
  });

  it("revalidateAdminPath selalu merevalidasi rute internal /admin/... walau mode host aktif", () => {
    const prev = process.env.ADMIN_HOST;
    process.env.ADMIN_HOST = "admin.v-com.id";
    try {
      revalidatePathMock.mockClear();
      revalidateAdminPath("/produk");
      revalidateAdminPath("/");
      expect(revalidatePathMock).toHaveBeenNthCalledWith(1, "/admin/produk");
      expect(revalidatePathMock).toHaveBeenNthCalledWith(2, "/admin");
    } finally {
      if (prev === undefined) delete process.env.ADMIN_HOST;
      else process.env.ADMIN_HOST = prev;
    }
  });

  it("sanitizeAdminNextPath menolak URL eksternal dan menormalkan path aman", () => {
    expect(sanitizeAdminNextPath("https://evil.com")).toBe("/admin");
    expect(sanitizeAdminNextPath("//evil.com/x")).toBe("/admin");
    expect(sanitizeAdminNextPath("/produk")).toBe("/produk");
  });

  it("assertAdminHostInProduction gagal bila ADMIN_HOST kosong tanpa penanda, namun lulus bila ALLOW_ADMIN_PATH_IN_PRODUCTION=1", () => {
    expect(() =>
      assertAdminHostInProduction({
        VERCEL_ENV: "production",
        ADMIN_HOST: "",
      })
    ).toThrow(/ALLOW_ADMIN_PATH_IN_PRODUCTION=1/);

    expect(() =>
      assertAdminHostInProduction({
        VERCEL_ENV: "production",
        ADMIN_HOST: "",
        ALLOW_ADMIN_PATH_IN_PRODUCTION: "1",
      })
    ).not.toThrow();
  });
});
