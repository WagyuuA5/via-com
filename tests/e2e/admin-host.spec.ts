import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const DEFAULT_PORT = process.env.E2E_PORT ?? "3006";
const PUBLIC_URL = (
  process.env.PUBLIC_BASE_URL ?? `http://localhost:${DEFAULT_PORT}`
).replace(/\/+$/, "");
const ADMIN_URL = (
  process.env.ADMIN_BASE_URL ?? `http://admin.localhost:${DEFAULT_PORT}`
).replace(/\/+$/, "");

test.describe("10D-F.3 Two-Host Separation E2E (localhost & admin.localhost)", () => {
  test("Host publik menolak semua varian /admin (404), robots tanpa /admin, dan bundel tidak membocorkan ADMIN_HOST", async ({
    request,
  }) => {
    for (const p of ["/admin", "/en/admin", "/ADMIN", "/%61dmin", "/admin-auth/login", "/daftar", "/admin-auth/daftar"]) {
      const res = await request.get(`${PUBLIC_URL}${p}`, { maxRedirects: 0 });
      expect(res.status(), `Public ${p} must be 404`).toBe(404);
    }

    // Next.js normalizes //admin -> /admin (308) before middleware; final response must be 404
    const doubleSlashRes = await request.get(`${PUBLIC_URL}//admin`);
    expect(doubleSlashRes.status(), "Public //admin final status must be 404").toBe(404);

    const robots = await request.get(`${PUBLIC_URL}/robots.txt`);
    expect(robots.status()).toBe(200);
    const robotsTxt = await robots.text();
    expect(robotsTxt).not.toContain("/admin");
    expect(robotsTxt).toContain("Sitemap:");

    const home = await request.get(`${PUBLIC_URL}/`);
    expect(home.status()).toBe(200);
    const homeHtml = await home.text();
    expect(homeHtml).not.toContain("admin.localhost");
    expect(homeHtml).not.toContain("Buka Via Computama Admin");

    const health = await request.get(`${PUBLIC_URL}/api/health`);
    expect(health.status()).toBe(200);
    expect(health.headers()["cache-control"]).toContain("no-store");
  });

  test("Host admin: redirect login, 308 /admin/x -> /x, 404 rute publik, robots Disallow /, header ketat, cookie host-only", async ({
    request,
  }) => {
    const adminParsed = new URL(ADMIN_URL);
    const adminFetchBase = adminParsed.hostname.endsWith(".localhost")
      ? `http://127.0.0.1:${adminParsed.port || "80"}`
      : ADMIN_URL;
    const adminHeaders = { host: adminParsed.host };

    const rootRes = await request.get(`${adminFetchBase}/`, {
      maxRedirects: 0,
      headers: adminHeaders,
    });
    expect([302, 307]).toContain(rootRes.status());
    expect(rootRes.headers()["location"]).toContain("/login");
    expect(rootRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    expect(rootRes.headers()["referrer-policy"]).toBe("no-referrer");
    expect(rootRes.headers()["cache-control"]).toContain("no-store");
    expect(rootRes.headers()["content-security-policy"]).not.toContain(
      "openstreetmap"
    );

    const setCookie = rootRes.headers()["set-cookie"] ?? "";
    expect(setCookie.toLowerCase()).not.toContain("domain=");

    const canonRes = await request.get(`${adminFetchBase}/admin/produk`, {
      maxRedirects: 0,
      headers: adminHeaders,
    });
    expect(canonRes.status()).toBe(308);
    expect(canonRes.headers()["location"]).toMatch(/\/produk$/);

    for (const pubPath of ["/sewa", "/beli", "/en", "/blog/x", "/penawaran"]) {
      const r = await request.get(`${adminFetchBase}${pubPath}`, {
        maxRedirects: 0,
        headers: adminHeaders,
      });
      expect(r.status(), `Admin host ${pubPath} must be 404`).toBe(404);
    }

    const robots = await request.get(`${adminFetchBase}/robots.txt`, {
      headers: adminHeaders,
    });
    expect(robots.status()).toBe(200);
    expect((await robots.text()).trim()).toBe("User-agent: *\nDisallow: /");

    const health = await request.get(`${adminFetchBase}/api/health`, {
      headers: adminHeaders,
    });
    expect(health.status()).toBe(200);
    expect(health.headers()["cache-control"]).toContain("no-store");
  });

  test("Halaman login admin (/login di host admin): merek Admin Via Computama, tanpa Daftar/bahasa, dan 0 pelanggaran axe serious/critical", async ({
    page,
    request,
  }) => {
    const noTokenRes = await request.get(`${ADMIN_URL}/daftar`, {
      maxRedirects: 0,
    });
    expect(noTokenRes.status(), "Admin /daftar without token must be 404").toBe(404);

    const res = await page.goto(`${ADMIN_URL}/login`, {
      waitUntil: "domcontentloaded",
    });
    expect(res?.status()).toBe(200);
    await expect(page.getByText("Admin Via Computama", { exact: true })).toBeVisible();
    await expect(page.getByText("Khusus pengelola", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Masuk Admin" })).toBeVisible();
    await expect(page.getByRole("link", { name: /daftar|register/i })).toHaveCount(0);

    const axe = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = axe.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical"
    );
    expect(
      seriousOrCritical,
      `Axe violations on admin /login: ${JSON.stringify(seriousOrCritical.map((v) => v.id))}`
    ).toHaveLength(0);
  });
});
