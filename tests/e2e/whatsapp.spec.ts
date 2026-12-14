import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("WhatsApp Click-to-Chat Contacts (Fase 11B)", () => {
  test("FAB opens picker with Admin 1 & Admin 2 links, passes axe, and closes on Esc", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const fab = page.locator("[data-wa-fab]");
    await expect(fab).toBeVisible();
    await fab.click();

    const dialog = page.getByRole("dialog", { name: /Pilih Admin WhatsApp/i });
    await expect(dialog).toBeVisible();

    const admin1Link = dialog.locator('a[href^="https://wa.me/6285694540860"]');
    const admin2Link = dialog.locator('a[href^="https://wa.me/6285711117108"]');
    await expect(admin1Link).toBeVisible();
    await expect(admin2Link).toBeVisible();
    await expect(admin1Link).toHaveAttribute("rel", /noopener/);
    await expect(admin1Link).toHaveAttribute("target", "_blank");

    const axe = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    const serious = axe.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    );
    expect(serious).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("without JavaScript, FAB links to /kontak which exposes both Admin WhatsApp links", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const fab = page.locator("[data-wa-fab]");
    await expect(fab).toHaveAttribute("href", /\/kontak$/);

    await page.goto("/kontak", { waitUntil: "load" });
    await expect(
      page.locator('a[href^="https://wa.me/6285694540860"]').first()
    ).toBeAttached();
    await expect(
      page.locator('a[href^="https://wa.me/6285711117108"]').first()
    ).toBeAttached();
    const html = await page.content();
    expect(html).toContain("Admin 1");
    expect(html).toContain("Admin 2");

    await context.close();
  });
});
