import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";

async function loginAsAdmin(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/kata sandi|password/i).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /masuk|login/i }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), {
    timeout: 15_000,
  });
}

test.describe("Runtime revalidation tanpa build ulang (1.3c)", () => {
  test("ubah company_profile telepon -> /kontak & footer berubah lalu dikembalikan", async ({
    page,
  }) => {
    test.skip(
      !ADMIN_EMAIL || !ADMIN_PASSWORD,
      "PENDING: isi E2E_ADMIN_EMAIL & E2E_ADMIN_PASSWORD di .env.test.local dan jalankan terhadap build produksi (next start)",
    );

    await loginAsAdmin(page);
    await page.goto("/admin/pengaturan");

    const phoneInput = page.getByLabel(/telepon/i).first();
    const originalPhone = await phoneInput.inputValue();
    const testPhone = "+62 21 5550-9988 (UJI REVAL)";

    try {
      await phoneInput.fill(testPhone);
      await page.getByRole("button", { name: /simpan/i }).first().click();
      await expect(page.getByText(/berhasil|tersimpan/i)).toBeVisible({
        timeout: 10_000,
      });

      // Cek /kontak & footer tanpa build ulang
      await page.goto("/kontak");
      await expect(page.getByText(testPhone).first()).toBeVisible();
      await expect(page.locator("footer").getByText(testPhone)).toBeVisible();
    } finally {
      // Kembalikan nilai awal
      await page.goto("/admin/pengaturan");
      await phoneInput.fill(originalPhone);
      await page.getByRole("button", { name: /simpan/i }).first().click();
      await expect(page.getByText(/berhasil|tersimpan/i)).toBeVisible({
        timeout: 10_000,
      });
    }
  });

  test("ubah nama produk sewa uji -> /sewa dan detail berubah lalu dikembalikan", async ({
    page,
  }) => {
    test.skip(
      !ADMIN_EMAIL || !ADMIN_PASSWORD,
      "PENDING: isi E2E_ADMIN_EMAIL & E2E_ADMIN_PASSWORD di .env.test.local dan jalankan terhadap build produksi (next start)",
    );

    await loginAsAdmin(page);
    await page.goto("/admin/produk");

    const firstEditLink = page.locator('a[href^="/admin/produk/"]').first();
    await firstEditLink.click();
    await page.waitForURL(/\/admin\/produk\/[^/]+$/);

    const nameInput = page.getByLabel(/nama produk/i);
    const slugInput = page.getByLabel(/slug/i);
    const originalName = await nameInput.inputValue();
    const slug = await slugInput.inputValue();
    const testName = `${originalName} [UJI-REVAL]`;

    try {
      await nameInput.fill(testName);
      await page.getByRole("button", { name: /simpan/i }).first().click();
      await expect(page.getByText(/berhasil|tersimpan/i)).toBeVisible({
        timeout: 10_000,
      });

      await page.goto(`/sewa/${slug}`);
      await expect(page.getByText(testName).first()).toBeVisible();
      await page.goto("/sewa");
      await expect(page.getByText(testName).first()).toBeVisible();
    } finally {
      await page.goto("/admin/produk");
      await firstEditLink.click();
      await nameInput.fill(originalName);
      await page.getByRole("button", { name: /simpan/i }).first().click();
      await expect(page.getByText(/berhasil|tersimpan/i)).toBeVisible({
        timeout: 10_000,
      });
    }
  });
});
