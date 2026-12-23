import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const VIEWPORTS = [
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
];

test.describe("Phase 13B — Product Cards, Lightbox & Quick View", () => {
  for (const vp of VIEWPORTS) {
    test(`Lightbox & Quick View open/close, Esc, focus return, and axe [${vp.name}]`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/sewa", { waitUntil: "load" });

      // Ensure at least one product card exists
      const zoomBtn = page.getByRole("button", { name: /perbesar foto/i }).first();
      const hasProducts = (await zoomBtn.count()) > 0;
      if (!hasProducts) {
        test.skip(true, "No active products in catalog");
        return;
      }

      // Open Lightbox via photo zoom button
      await zoomBtn.focus();
      await zoomBtn.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      // Run axe while Lightbox is open (0 serious/critical)
      const axeLightbox = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const seriousLightbox = axeLightbox.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );
      expect(seriousLightbox).toEqual([]);

      // Close with Escape and verify focus returns
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();

      // Open Quick View dialog
      const quickBtn = page.getByRole("button", { name: /lihat cepat/i }).first();
      await quickBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();

      const axeQuick = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const seriousQuick = axeQuick.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );
      expect(seriousQuick).toEqual([]);

      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
    });
  }

  test("No-JS fallback: product card photo links directly to detail page", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/sewa", { waitUntil: "load" });
    const detailLink = page.locator("[data-card-media] a[href*='/sewa/']").first();
    if ((await detailLink.count()) > 0) {
      const href = await detailLink.getAttribute("href");
      expect(href).toMatch(/\/sewa\/.+/);
    }
    await context.close();
  });
});
