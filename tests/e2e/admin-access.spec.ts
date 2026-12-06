import { expect, test } from "@playwright/test";

const USER_EMAIL = process.env.E2E_USER_EMAIL ?? "";
const USER_PASSWORD = process.env.E2E_USER_PASSWORD ?? "";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";

async function loginWithEmail(
  page: import("@playwright/test").Page,
  email: string,
  password: string,
) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/kata sandi|password/i).fill(password);
  await page.getByRole("button", { name: /masuk|login/i }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), {
    timeout: 15_000,
  });
}

test.describe("Admin access & route protection (1.2)", () => {
  test("(a) anon ke /admin dialihkan ke /login?next=%2Fadmin", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("(d) /en/admin dialihkan aman ke /admin lalu ke /login bagi anon", async ({
    request,
  }) => {
    const res = await request.get("/en/admin", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toMatch(/\/admin$/);
  });

  test("(b) user biasa login lalu ke /admin ditolak / dialihkan keluar", async ({
    page,
  }) => {
    test.skip(
      !USER_EMAIL || !USER_PASSWORD,
      "PENDING: isi E2E_USER_EMAIL & E2E_USER_PASSWORD di .env.test.local",
    );
    await loginWithEmail(page, USER_EMAIL, USER_PASSWORD);
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin(\/|$)/);
  });

  test("(c) admin login masuk ke /admin (admin_mfa_required = false di env uji)", async ({
    page,
  }) => {
    test.skip(
      !ADMIN_EMAIL || !ADMIN_PASSWORD,
      "PENDING: isi E2E_ADMIN_EMAIL & E2E_ADMIN_PASSWORD di .env.test.local",
    );
    await loginWithEmail(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
