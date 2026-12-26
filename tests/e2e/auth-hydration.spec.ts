import { expect, test } from "@playwright/test";

const PUBLIC_URL = (
  process.env.PUBLIC_BASE_URL ??
  process.env.PLAYWRIGHT_BASE_URL ??
  "http://localhost:3000"
).replace(/\/+$/, "");

const ADMIN_URL = process.env.ADMIN_BASE_URL?.replace(/\/+$/, "") ?? "";
const ADMIN_INVITE_TOKEN = process.env.E2E_ADMIN_INVITE_TOKEN ?? "";

const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/login?next=%2Fakun",
  "/login?next=%2Fadmin",
  "/en/login",
  "/en/login?next=%2Fen%2Fakun",
  "/register",
  "/en/register",
  "/lupa-password",
  "/en/lupa-password",
];

function isHydrationOrRuntimeError(text: string): boolean {
  if (text.includes("challenges.cloudflare.com")) return false;
  return (
    /hydrat/i.test(text) ||
    /did not match/i.test(text) ||
    /server rendered html/i.test(text) ||
    /text content does not match/i.test(text)
  );
}

test.describe("Auth & Admin-Auth Hydration Integrity (0 hydration/console errors)", () => {
  for (const vp of [
    { width: 1536, height: 900, label: "desktop-1536" },
    { width: 390, height: 844, label: "mobile-390" },
  ]) {
    test(`Rute autentikasi pelanggan (${vp.label}, ID & EN, dengan & tanpa ?next=): 0 error hidrasi`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        locale: "id-ID",
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await ctx.newPage();
      const errors: string[] = [];

      page.on("console", (msg) => {
        const text = msg.text();
        if (
          (msg.type() === "error" && !text.includes("challenges.cloudflare.com")) ||
          isHydrationOrRuntimeError(text)
        ) {
          errors.push(`[console.${msg.type()}] ${text}`);
        }
      });
      page.on("pageerror", (err) => {
        errors.push(`[pageerror] ${String(err)}`);
      });

      for (const route of PUBLIC_AUTH_ROUTES) {
        errors.length = 0;
        const res = await page.goto(`${PUBLIC_URL}${route}`, {
          waitUntil: "domcontentloaded",
        });
        expect(res?.status(), `Status for ${route}`).toBeLessThan(400);
        await page.waitForTimeout(450);

        // Pastikan <header> dan tautan logo Via Computama ada dengan struktur konsisten
        await expect(page.locator("header")).toBeVisible();
        await expect(
          page.locator('header a[aria-label="Via Computama"]')
        ).toBeVisible();

        expect(
          errors,
          `Console/hydration errors on ${route} (${vp.label}): ${errors.join(" | ")}`
        ).toHaveLength(0);
      }

      // Uji redirect /akun -> /login?next=%2Fakun
      errors.length = 0;
      await page.goto(`${PUBLIC_URL}/akun`, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/login\?next=%2Fakun/);
      await page.waitForTimeout(450);
      expect(errors, `Redirect /akun -> /login errors (${vp.label})`).toHaveLength(0);

      await ctx.close();
    });

    test(`Rute autentikasi host admin (${vp.label}: /login, /lupa-password, /daftar?token=...): 0 error hidrasi`, async ({
      browser,
    }) => {
      test.skip(
        !ADMIN_URL,
        "Jalankan dengan ADMIN_BASE_URL=http://admin.localhost:<port> untuk menguji host admin."
      );

      const ctx = await browser.newContext({
        locale: "id-ID",
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await ctx.newPage();
      const errors: string[] = [];

      page.on("console", (msg) => {
        const text = msg.text();
        if (
          (msg.type() === "error" && !text.includes("challenges.cloudflare.com")) ||
          isHydrationOrRuntimeError(text)
        ) {
          errors.push(`[console.${msg.type()}] ${text}`);
        }
      });
      page.on("pageerror", (err) => {
        errors.push(`[pageerror] ${String(err)}`);
      });

      const adminRoutes = ["/login", "/login?next=%2Fpengguna", "/lupa-password"];
      if (ADMIN_INVITE_TOKEN) {
        adminRoutes.push(`/daftar?token=${ADMIN_INVITE_TOKEN}`);
      }

      for (const route of adminRoutes) {
        errors.length = 0;
        const res = await page.goto(`${ADMIN_URL}${route}`, {
          waitUntil: "domcontentloaded",
        });
        expect(res?.status(), `Admin status for ${route}`).toBe(200);
        await page.waitForTimeout(450);
        await expect(page.getByText("Admin Via Computama")).toBeVisible();
        await expect(page.getByText("Khusus pengelola")).toBeVisible();
        expect(
          errors,
          `Admin console/hydration errors on ${route} (${vp.label}): ${errors.join(" | ")}`
        ).toHaveLength(0);
      }

      await ctx.close();
    });
  }
});
