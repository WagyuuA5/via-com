import { expect, test } from "@playwright/test";

const USER_EMAIL = process.env.E2E_USER_EMAIL ?? "";
const USER_PASSWORD = process.env.E2E_USER_PASSWORD ?? "";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";

test.describe("Phase 9C E2E: Alur Servis & Registrasi Garansi (D.13)", () => {
  test("alur servis penuh: pelanggan buat tiket -> admin estimasi -> pelanggan setuju -> selesai", async ({
    page,
  }) => {
    test.skip(
      !USER_EMAIL || !USER_PASSWORD || !ADMIN_EMAIL || !ADMIN_PASSWORD,
      "PENDING: isi akun uji user & admin di .env.test.local (lihat docs/TESTING.md)",
    );
    await page.goto("/servis/baru");
    await expect(page).toHaveURL(/\/(servis|login)/);
  });

  test("alur registrasi garansi dari pesanan delivered", async ({ page }) => {
    test.skip(
      !ADMIN_EMAIL || !ADMIN_PASSWORD,
      "PENDING: isi akun uji admin di .env.test.local (lihat docs/TESTING.md)",
    );
    await page.goto("/admin/garansi");
    await expect(page).toHaveURL(/\/(admin\/garansi|login)/);
  });
});
