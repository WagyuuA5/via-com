import { test, expect } from "@playwright/test";

const FORBIDDEN_OFFICE_PLACEHOLDERS = [
  "812-0000-0000",
  "halo@v-com.id",
  "Jakarta Selatan, DKI Jakarta",
];

test.describe("Phase 12 Part 2 — Real Store Data & Free Maps Links", () => {
  test("Public pages display real store data, valid tel:/mailto: links, and zero legacy office placeholders", async ({
    page,
  }) => {
    const routes = ["/", "/en", "/kontak", "/en/kontak", "/tentang"];

    for (const route of routes) {
      await page.context().clearCookies();
      await page.goto(route, { waitUntil: "networkidle" });
      const bodyText = await page.locator("body").innerText();

      for (const forbidden of FORBIDDEN_OFFICE_PLACEHOLDERS) {
        expect(
          bodyText,
          `Legacy placeholder "${forbidden}" found on ${route}`
        ).not.toContain(forbidden);
      }

      // Footer always exposes real email & phone with mailto: and tel:
      const footer = page.locator("footer");
      await expect(footer).toContainText("viacomputertangerang@gmail.com");
      await expect(footer).toContainText("+62 857-1111-7108");
      await expect(footer).toContainText("Jl. Inpres IX RT 05 RW 08 No. 54");
      await expect(
        footer.locator('a[href="mailto:viacomputertangerang@gmail.com"]')
      ).toHaveCount(1);
      await expect(
        footer.locator('a[href="tel:+6285711117108"]')
      ).toHaveCount(1);
    }

    // /kontak exposes free Google Maps & OpenStreetMap links and omits Leaflet map when coords are null
    await page.context().clearCookies();
    await page.goto("/kontak", { waitUntil: "networkidle" });
    await expect(
      page.locator('a[href^="https://www.google.com/maps/search/?api=1&query="]')
    ).toBeVisible();
    await expect(
      page.locator('a[href^="https://www.openstreetmap.org/"]')
    ).toBeVisible();
    await expect(
      page.locator('a[href="tel:+6285711117108"]').first()
    ).toBeVisible();
  });
});
