import { describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("next-intl/middleware", () => ({
  default: () => () => NextResponse.next(),
}));

import { handleMiddleware } from "@/middleware";

const HOST_MODE_ENV = {
  ADMIN_HOST: "admin.v-com.id",
  PUBLIC_HOST: "v-com.id",
  NEXT_PUBLIC_SITE_URL: "https://v-com.id",
  NODE_ENV: "production",
};

const PATH_MODE_ENV = {
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NODE_ENV: "development",
};

const noopSession = async (
  _req: NextRequest,
  baseResponse?: NextResponse
) => baseResponse ?? NextResponse.next();

function makeReq(
  url: string,
  host: string,
  extraHeaders?: Record<string, string>
): NextRequest {
  const headers = new Headers({ host, ...(extraHeaders ?? {}) });
  return new NextRequest(url, { headers });
}

describe("Middleware two-host matrix (10D-F.2, tanpa server)", () => {
  it("01. admin host '/' -> internal rewrite ke /admin dengan header admin", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://admin.v-com.id/admin");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
  });

  it("02. admin host '/produk' -> internal rewrite ke /admin/produk", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/produk?q=laptop", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-rewrite")).toBe(
      "https://admin.v-com.id/admin/produk?q=laptop"
    );
  });

  it("03. admin host '/login' -> internal rewrite ke /admin-auth/login (CSP mengizinkan Turnstile)", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/login", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-rewrite")).toBe(
      "https://admin.v-com.id/admin-auth/login"
    );
    expect(res.headers.get("content-security-policy")).toContain(
      "challenges.cloudflare.com"
    );
  });

  it("04. admin host '/admin/produk' -> 308 permanen ke '/produk'", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/admin/produk", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://admin.v-com.id/produk");
  });

  it("05. admin host '/sewa' -> 404", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/sewa", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("06. admin host '/en' -> 404", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/en", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("07. admin host '/blog/x' (slug publik non-UUID) -> 404", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/blog/x", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("08. admin host '/api/health' -> 200 pass-through", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/api/health", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(200);
  });

  it("09. admin host '/robots.txt' -> 200 Disallow: /", async () => {
    const res = await handleMiddleware(
      makeReq("https://admin.v-com.id/robots.txt", "admin.v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("10. publik host '/admin' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id/admin", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("11. publik host '/en/admin' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id/en/admin", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("12. publik host '/ADMIN' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id/ADMIN", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("13. publik host '//admin' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id//admin", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("14. publik host '/%61dmin' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id/%61dmin", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("15. publik host dengan spoof x-forwarded-host: admin.v-com.id tetap ditolak 404", async () => {
    const res = await handleMiddleware(
      makeReq("https://v-com.id/admin", "v-com.id", {
        "x-forwarded-host": "admin.v-com.id",
      }),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("16. host asing (*.vercel.app) '/admin' -> 404 (mode host)", async () => {
    const res = await handleMiddleware(
      makeReq("https://vcom-preview.vercel.app/admin", "vcom-preview.vercel.app"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(res.status).toBe(404);
  });

  it("17. mode path (tanpa ADMIN_HOST) tetap mengizinkan '/admin' dan '/sewa'", async () => {
    const adminRes = await handleMiddleware(
      makeReq("http://localhost:3000/admin", "localhost:3000"),
      PATH_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(adminRes.status).toBe(200);

    const pubRes = await handleMiddleware(
      makeReq("http://localhost:3000/sewa", "localhost:3000"),
      PATH_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(pubRes.status).not.toBe(404);
  });

  it("18. '/klien' dan '/en/klien' di host publik dialihkan permanen (308) ke beranda", async () => {
    const idRes = await handleMiddleware(
      makeReq("https://v-com.id/klien", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(idRes.status).toBe(308);
    expect(idRes.headers.get("location")).toBe("https://v-com.id/");

    const enRes = await handleMiddleware(
      makeReq("https://v-com.id/en/klien", "v-com.id"),
      HOST_MODE_ENV,
      { runUpdateSession: noopSession }
    );
    expect(enRes.status).toBe(308);
    expect(enRes.headers.get("location")).toBe("https://v-com.id/en");
  });
});
