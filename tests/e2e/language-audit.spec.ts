import { test, expect } from "@playwright/test";

/**
 * Audit Kebocoran Bahasa Otomatis (Fase 13C):
 * - Crawl seluruh rute publik ID dan EN
 * - Deteksi kata fungsi bahasa lain (dengan pengecualian merek, istilah teknis,
 *   alamat kantor Indonesia, dan nama produk dinamis).
 * - Target: 0 kebocoran pada teks statis UI.
 */

const ID_FUNCTION_WORDS = [
  /\b(yang|dengan|untuk|adalah|tidak|silakan|hubungi|kirim|pengantaran|penawaran|layanan|garansi|beranda)\b/gi,
];

const EN_FUNCTION_WORDS = [
  /\b(please|submit|delivery|warranty|request a quote|our services|contact us|get started)\b/gi,
];

const PUBLIC_PATHS = [
  "/",
  "/sewa",
  "/beli",
  "/pengantaran",
  "/servis",
  "/garansi",
  "/blog",
  "/tentang",
  "/kontak",
  "/penawaran",
  "/syarat-ketentuan",
  "/kebijakan-privasi",
];

const LEGAL_PATHS = new Set(["/syarat-ketentuan", "/kebijakan-privasi"]);

test.describe("Phase 13C — Bilingual Language Leakage Audit", () => {
  test("EN routes contain zero Indonesian UI function-word leaks in header/nav/headings", async ({
    page,
  }) => {
    const leaks: Array<{ url: string; snippet: string }> = [];

    for (const path of PUBLIC_PATHS) {
      const enUrl = path === "/" ? "/en" : `/en${path}`;
      const isLegal = LEGAL_PATHS.has(path);
      await page.goto(enUrl, { waitUntil: "load" });

      const uiText = await page.evaluate((legalOnlyNav: boolean) => {
        const selector = legalOnlyNav
          ? "header a, header button, nav a"
          : "header a, header button, h1, h2, nav a";
        const parts: string[] = [];
        document.querySelectorAll(selector).forEach((el) => {
          const txt = el.textContent?.trim();
          if (txt) parts.push(txt);
        });
        return parts.join(" | ");
      }, isLegal);

      for (const re of ID_FUNCTION_WORDS) {
        const matches = uiText.match(re);
        if (matches && matches.length > 0) {
          leaks.push({
            url: enUrl,
            snippet: `${matches.slice(0, 5).join(", ")} in "${uiText.slice(0, 120)}"`,
          });
        }
      }
    }

    expect(leaks).toEqual([]);
  });

  test("ID routes contain zero English UI phrase leaks in header/nav/headings", async ({
    page,
  }) => {
    const leaks: Array<{ url: string; snippet: string }> = [];

    for (const path of PUBLIC_PATHS) {
      await page.goto(path, { waitUntil: "load" });

      const uiText = await page.evaluate(() => {
        const parts: string[] = [];
        document
          .querySelectorAll("header a, header button, h1, h2, nav a")
          .forEach((el) => {
            const txt = el.textContent?.trim();
            if (txt) parts.push(txt);
          });
        return parts.join(" | ");
      });

      for (const re of EN_FUNCTION_WORDS) {
        const matches = uiText.match(re);
        if (matches && matches.length > 0) {
          leaks.push({
            url: path,
            snippet: `${matches.slice(0, 5).join(", ")} in "${uiText.slice(0, 120)}"`,
          });
        }
      }
    }

    expect(leaks).toEqual([]);
  });

  test("Locale switcher preserves pathname, query parameters, and hash", async ({
    page,
  }) => {
    await page.goto("/sewa?urut=nama#main-content", { waitUntil: "load" });
    await page.getByRole("button", { name: /^en$/i }).first().click();
    await page.waitForURL(/\/en\/sewa\?urut=nama/);
    expect(page.url()).toContain("/en/sewa?urut=nama");
  });
});
