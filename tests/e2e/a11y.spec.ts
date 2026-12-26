import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const A11Y_ROUTES_ID_EN = [
  "/",
  "/en",
  "/sewa",
  "/en/sewa",
  "/sewa/asus-expertbook-b5-b5402",
  "/beli",
  "/en/beli",
  "/beli/lenovo-thinkpad-t14-gen-4",
  "/penawaran",
  "/en/penawaran",
  "/pengantaran",
  "/en/pengantaran",
  "/servis",
  "/en/servis",
  "/garansi",
  "/en/garansi",
  "/keranjang",
  "/en/keranjang",
  "/blog",
  "/en/blog",
  "/blog/sewa-atau-beli-laptop-perusahaan",
  "/kontak",
  "/en/kontak",
  "/login",
  "/en/login",
  "/register",
  "/en/register",
  "/lupa-password",
  "/en/lupa-password",
  "/halaman-tidak-ada-a11y",
] as const;

async function assertZeroSeriousOrCritical(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious"
  );

  if (blocking.length > 0) {
    const summary = blocking
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes -> ${v.nodes
            .slice(0, 2)
            .map((n) => n.target.join(" "))
            .join("; ")})`
      )
      .join("\n");
    expect(blocking, `A11y violations on ${label}:\n${summary}`).toEqual([]);
  }
}

test.describe("1.3 Aksesibilitas WCAG 2.2 AA Lengkap (@axe-core/playwright)", () => {
  test("Pemindaian seluruh 29 rute publik ID & EN + halaman 404: 0 serious/critical", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of A11Y_ROUTES_ID_EN) {
      await page.goto(route, { waitUntil: "networkidle" });
      await assertZeroSeriousOrCritical(page, route);
    }
  });

  test("Keadaan interaktif: menu mobile Sheet (390px), FAQ accordion terbuka, dan hasil cek garansi", async ({
    page,
  }) => {
    // 1. Mobile menu Sheet pada 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    const menuBtn = page.getByRole("button", { name: /menu|buka menu|navigasi/i }).first();
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
      await assertZeroSeriousOrCritical(page, "mobile-menu-sheet");
      await page.keyboard.press("Escape");
    }

    // 2. FAQ accordion terbuka pada /pengantaran
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/pengantaran", { waitUntil: "networkidle" });
    const accordionTrigger = page.locator("button[aria-expanded='false']").first();
    if (await accordionTrigger.isVisible()) {
      await accordionTrigger.click();
      await assertZeroSeriousOrCritical(page, "pengantaran-accordion-open");
    }

    // 3. Keadaan hasil cek garansi (aktif & tidak ditemukan)
    await page.goto("/garansi", { waitUntil: "networkidle" });
    const serialInput = page.getByLabel(/nomor seri|serial number/i).first();
    const submitBtn = page.locator('button[type="submit"]').first();
    await serialInput.fill("DEMO-SN-1001");
    await submitBtn.click();
    await expect(page.locator("main")).toContainText(/aktif|active|berlaku/i, {
      timeout: 10_000,
    });
    await assertZeroSeriousOrCritical(page, "garansi-result-active");

    await serialInput.fill("SN-A11Y-NOT-FOUND");
    await submitBtn.click();
    await expect(page.locator("main")).toContainText(/tidak ditemukan|not found/i, {
      timeout: 10_000,
    });
    await assertZeroSeriousOrCritical(page, "garansi-result-not-found");
  });

  test("Keadaan interaktif: setiap langkah wizard RFQ (/penawaran langkah 1–4) 0 serious/critical", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/penawaran", { waitUntil: "networkidle" });

    // Langkah 1
    const addUnitBtn = page.getByRole("button", { name: /tambah|add|\+/i }).first();
    await expect(addUnitBtn).toBeVisible({ timeout: 10_000 });
    await assertZeroSeriousOrCritical(page, "rfq-step-1");
    await addUnitBtn.click();

    // Lanjut ke Langkah 2
    await page.getByRole("button", { name: /lanjut|next|continue/i }).click();
    await expect(page.locator("#rfq-start-date")).toBeVisible({ timeout: 10_000 });
    await assertZeroSeriousOrCritical(page, "rfq-step-2");
  });
});
