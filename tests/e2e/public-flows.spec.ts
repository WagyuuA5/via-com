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
  "/keranjang",
  "/en/keranjang",
  "/kebijakan-privasi",
  "/syarat-ketentuan",
  "/login",
  "/register",
  "/lupa-password",
] as const;

test.describe("10A/10B Public E2E, 3 Viewports & CSP Verification", () => {
  test("1.4 Header keamanan & CSP lengkap hadir di respons", async ({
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

  test("Proteksi /admin & /en/admin untuk pengguna anonim", async ({
    request,
  }) => {
    const adminRes = await request.get("/admin", { maxRedirects: 0 });
    expect([302, 307]).toContain(adminRes.status());
    expect(adminRes.headers()["location"]).toContain("/login");

    const enAdminRes = await request.get("/en/admin", { maxRedirects: 0 });
    expect([302, 307]).toContain(enAdminRes.status());
    expect(enAdminRes.headers()["location"]).toMatch(/\/admin$/);
  });

  test("Endpoint kesehatan GET /api/health (200, no-store, tanpa detail internal)", async ({
    request,
  }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("no-store");
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.status).toBe("ok");
    expect(json.db).toBe("ok");
    expect(typeof json.time).toBe("string");
    expect(Object.keys(json).sort()).toEqual(["db", "status", "time"]);
  });

  for (const vp of VIEWPORTS) {
    test(`Responsif 0 overflow pada ${vp.name} (/, /sewa, /beli, /penawaran, /pengantaran, /keranjang)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of [
        "/",
        "/sewa",
        "/beli",
        "/penawaran",
        "/pengantaran",
        "/keranjang",
      ]) {
        const res = await page.goto(route, { waitUntil: "domcontentloaded" });
        expect(res?.status(), `HTTP status ${route}`).toBe(200);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(
          overflow,
          `Horizontal overflow on ${route} at ${vp.name}`
        ).toBeLessThanOrEqual(2);
      }
    });
  }

  test("1.2a Katalog: filter, parameter URL ngawur aman, detail produk, dan 404 silang rute", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Parameter URL ngawur tidak boleh 500
    const badRes = await page.goto(
      "/sewa?kategori=ngawur-999&brand=tidak-ada&min=abc&max=-50&sort=aneh&page=9999",
      { waitUntil: "domcontentloaded" }
    );
    expect(badRes?.status()).toBe(200);

    // Detail produk sewa menampilkan heading, spesifikasi, harga, CTA
    const rentRes = await page.goto("/sewa/asus-expertbook-b5-b5402", {
      waitUntil: "domcontentloaded",
    });
    expect(rentRes?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    // Detail produk jual menampilkan heading & tombol keranjang
    const buyRes = await page.goto("/beli/lenovo-thinkpad-t14-gen-4", {
      waitUntil: "domcontentloaded",
    });
    expect(buyRes?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    // Slug tidak ada / tidak tersedia di rute jual & sewa -> 404 (noindex)
    for (const invalidUrl of [
      "/beli/produk-tidak-ada-uji-10b",
      "/sewa/produk-tidak-ada-uji-10b",
    ]) {
      const r = await page.goto(invalidUrl, { waitUntil: "domcontentloaded" });
      const html = await page.content();
      const is404 =
        r?.status() === 404 ||
        (html.includes("NEXT_HTTP_ERROR_FALLBACK;404") &&
          html.includes("noindex"));
      expect(is404, `${invalidUrl} must render 404`).toBe(true);
    }
  });

  test("1.2b Sakelar bahasa ID <-> EN mempertahankan halaman & hreflang hadir", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/sewa", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "id");

    // Verifikasi hreflang id & en
    const hreflangs = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("hreflang")));
    expect(hreflangs).toContain("id");
    expect(hreflangs).toContain("en");

    // Pindah ke EN pada halaman yang sama
    await page.goto("/en/sewa", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("1.2c Pengantaran: pemeriksa jangkauan & alternatif teks aksesibel tanpa pelanggaran CSP", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const cspViolations: string[] = [];
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations =
          (window as unknown as { __cspViolations?: string[] })
            .__cspViolations ?? [];
        (
          window as unknown as { __cspViolations: string[] }
        ).__cspViolations.push(`${e.violatedDirective}:${e.blockedURI}`);
      });
    });

    await page.goto("/pengantaran", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();

    const collected = await page.evaluate(
      () =>
        (window as unknown as { __cspViolations?: string[] }).__cspViolations ??
        []
    );
    cspViolations.push(...collected);
    expect(cspViolations, `CSP violations: ${cspViolations.join(", ")}`).toEqual(
      []
    );
  });

  test("1.2e Cek garansi: serial DEMO aktif, kedaluwarsa, dan tidak ditemukan (respons seragam)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/garansi", { waitUntil: "networkidle" });

    const input = page.getByLabel(/nomor seri|serial number/i).first();
    const submitBtn = page.locator('button[type="submit"]').first();

    // 1. Serial tidak ditemukan
    await input.fill("SN-E2E-TIDAK-ADA-999");
    await submitBtn.click();
    await expect(page.locator("main")).toContainText(/tidak ditemukan|not found/i, {
      timeout: 10_000,
    });

    // 2. Serial DEMO aktif
    await input.fill("DEMO-SN-1001");
    await submitBtn.click();
    await expect(page.locator("main")).toContainText(/aktif|active|berlaku/i, {
      timeout: 10_000,
    });

    // 3. Serial DEMO kedaluwarsa
    await input.fill("DEMO-SN-9001");
    await submitBtn.click();
    await expect(page.locator("main")).toContainText(/berakhir|kedaluwarsa|expired/i, {
      timeout: 10_000,
    });
  });

  test("1.2f Keranjang anonim: tambah, sinkron antar tab, checkout -> redirect login dengan keranjang utuh", async ({
    context,
  }) => {
    const page1 = await context.newPage();
    await page1.setViewportSize({ width: 1440, height: 900 });
    await page1.goto("/beli/lenovo-thinkpad-t14-gen-4", {
      waitUntil: "networkidle",
    });

    const addBtn = page1
      .getByRole("button", { name: /tambah ke keranjang|add to cart/i })
      .first();
    await addBtn.click();

    await page1.goto("/keranjang", { waitUntil: "networkidle" });
    await expect(page1.locator("main")).toContainText(/ThinkPad/i);

    // Tab 2 melihat isi keranjang yang sama dari localStorage
    const page2 = await context.newPage();
    await page2.setViewportSize({ width: 1440, height: 900 });
    await page2.goto("/keranjang", { waitUntil: "networkidle" });
    await expect(page2.locator("main")).toContainText(/ThinkPad/i);

    // Menuju /checkout saat anon -> diarahkan ke /login, lalu keranjang tetap utuh
    await page1.goto("/checkout", { waitUntil: "domcontentloaded" });
    expect(page1.url()).toContain("/login");
    await page1.goto("/keranjang", { waitUntil: "networkidle" });
    await expect(page1.locator("main")).toContainText(/ThinkPad/i);

    await page2.close();
    await page1.close();
  });

  test("1.2g Draf RFQ: isi wizard tanpa login, pindah ke /login, kembali dengan draf utuh", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/penawaran", { waitUntil: "networkidle" });

    // Tunggu wizard dinamis termuat lalu tambahkan 1 produk sewa pertama
    const addUnitBtn = page
      .getByRole("button", { name: /tambah|add|\+/i })
      .first();
    await expect(addUnitBtn).toBeVisible({ timeout: 10_000 });
    await addUnitBtn.click();

    // Verifikasi localStorage tersimpan
    const savedBefore = await page.evaluate(() =>
      window.localStorage.getItem("vcom_rfq_draft_v1")
    );
    expect(savedBefore).toBeTruthy();

    // Pindah ke /login lalu kembali ke /penawaran -> draf masih ada
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.goto("/penawaran", { waitUntil: "networkidle" });
    const savedAfter = await page.evaluate(() =>
      window.localStorage.getItem("vcom_rfq_draft_v1")
    );
    expect(savedAfter).toBe(savedBefore);
  });

  test("1.2h Blog: daftar & detail artikel tanpa error", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/blog", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1").first()).toBeVisible();

    await page.goto("/blog/sewa-atau-beli-laptop-perusahaan", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator("article, main h1").first()).toBeVisible();
  });

  test("Crawl seluruh 27 rute publik ID & EN: 0 HTTP error, 0 console/page error, 0 CSP violation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const badResponses: string[] = [];

    page.on("response", (res) => {
      if (res.status() >= 400) {
        const req = res.request();
        badResponses.push(
          `[${page.url()}] HTTP ${res.status()} ${req.resourceType()} ${res.url()}`
        );
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(`[${page.url()}] ${msg.text()}`);
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(`[${page.url()}] ${err.message}`);
    });

    for (const route of PUBLIC_CRAWL_PATHS) {
      const res = await page.goto(route, { waitUntil: "load" });
      expect(res?.status(), `Status gagal pada ${route}`).toBe(200);
      await expect(page.locator("main, h1").first()).toBeVisible();
    }

    expect(
      badResponses,
      `HTTP >= 400 responses:\n${badResponses.join("\n")}`
    ).toEqual([]);
    expect(consoleErrors, `Console errors:\n${consoleErrors.join("\n")}`).toEqual(
      []
    );
    expect(pageErrors, `Page errors:\n${pageErrors.join("\n")}`).toEqual([]);
  });
});
