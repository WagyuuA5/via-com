import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-390x844", width: 390, height: 844 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
  { name: "desktop-1440x900", width: 1440, height: 900 },
] as const;

const PUBLIC_CRAWL_PATHS = [
  "/",
  "/en",
  "/sewa",
  "/en/sewa",
  "/beli",
  "/en/beli",
  "/penawaran",
  "/en/penawaran",
  "/pengantaran",
  "/en/pengantaran",
  "/garansi",
  "/en/garansi",
  "/servis",
  "/en/servis",
  "/blog",
  "/en/blog",
  "/kontak",
  "/en/kontak",
  "/tentang",
  "/en/tentang",
  "/kebijakan-privasi",
  "/syarat-ketentuan",
  "/login",
  "/register",
] as const;

test.describe("10A-A Public E2E & Security Headers", () => {
  test("header keamanan utama (CSP tanpa unsafe-eval, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options) hadir di respons", async ({
    request,
  }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["content-security-policy"]).toBeTruthy();
    expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["permissions-policy"]).toContain("camera=()");
  });

  test("perlindungan rute /admin & /en/admin untuk pengguna anonim", async ({
    request,
  }) => {
    const adminRes = await request.get("/admin", { maxRedirects: 0 });
    expect([302, 307]).toContain(adminRes.status());
    expect(adminRes.headers()["location"]).toContain("/login");

    const enAdminRes = await request.get("/en/admin", { maxRedirects: 0 });
    expect([302, 307]).toContain(enAdminRes.status());
    expect(enAdminRes.headers()["location"]).toMatch(/\/admin$/);
  });

  for (const vp of VIEWPORTS) {
    test(`responsif tanpa overflow horizontal pada ${vp.name} (/, /sewa, /penawaran)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ["/", "/sewa", "/penawaran"]) {
        const res = await page.goto(route, { waitUntil: "domcontentloaded" });
        expect(res?.status(), `HTTP status ${route}`).toBe(200);

        const overflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth - window.innerWidth
          );
        });
        expect(
          overflow,
          `Horizontal overflow on ${route} at ${vp.name}`
        ).toBeLessThanOrEqual(2);
      }
    });
  }

  test("produk khusus sewa / slug tidak ada merender halaman 404 (noindex) pada /beli/[slug]", async ({
    page,
  }) => {
    const res = await page.goto("/beli/produk-tidak-ada-uji-10a", {
      waitUntil: "domcontentloaded",
    });
    const html = await page.content();
    const is404Status = res?.status() === 404;
    const isStreamingNotFound =
      html.includes("NEXT_HTTP_ERROR_FALLBACK;404") &&
      html.includes("noindex");
    expect(is404Status || isStreamingNotFound).toBe(true);
  });

  test("crawl seluruh rute publik ID & EN: 0 HTTP error & 0 console/page error", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(`[${page.url()}] ${msg.text()}`);
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(`[${page.url()}] ${err.message}`);
    });

    for (const path of PUBLIC_CRAWL_PATHS) {
      const res = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `Status gagal pada ${path}`).toBe(200);
      await expect(page.locator("main, h1").first()).toBeVisible();
    }

    expect(consoleErrors, `Console errors:\n${consoleErrors.join("\n")}`).toEqual([]);
    expect(pageErrors, `Page errors:\n${pageErrors.join("\n")}`).toEqual([]);
  });
});
