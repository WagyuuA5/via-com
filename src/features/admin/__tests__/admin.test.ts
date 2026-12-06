import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminUnenrollTotpAction } from "../actions";
import { mapAdminDbError } from "../errors";
import { AdminAuthError, requireAdmin } from "../guard";
import {
  productFormSchema,
  slugifyText,
  stockAdjustSchema,
  validateProductImageFile,
  validateSettingValueByKey,
} from "../schemas";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockGetAal = vi.fn();
const mockListFactors = vi.fn();
const mockUnenroll = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: mockGetUser,
      mfa: {
        getAuthenticatorAssuranceLevel: mockGetAal,
        listFactors: mockListFactors,
        unenroll: mockUnenroll,
      },
    },
    from: mockFrom,
  }),
}));

describe("Phase 9A Admin schemas, guard, and error mapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates clean SEO slugs", () => {
    expect(slugifyText("Lenovo ThinkPad T14 Gen 4!")).toBe(
      "lenovo-thinkpad-t14-gen-4"
    );
    expect(slugifyText("  Apple   MacBook Pro  ")).toBe("apple-macbook-pro");
  });

  it("validates product form and rental/sale constraints", () => {
    const valid = productFormSchema.safeParse({
      name: "Lenovo ThinkPad T14",
      slug: "lenovo-thinkpad-t14",
      brand: "Lenovo",
      specs: [{ key: "cpu", value: "Core i7" }],
      images: [],
      isForSale: true,
      salePrice: 18500000,
      stockSale: 5,
      isForRent: true,
      pricePerDay: 150000,
      pricePerMonth: 2200000,
      minQty: 1,
      minDurationDays: 30,
      stockTotal: 10,
      stockAvailable: 8,
      isActive: true,
    });
    expect(valid.success).toBe(true);

    // stockAvailable > stockTotal rejected
    const badStock = productFormSchema.safeParse({
      name: "Lenovo ThinkPad T14",
      slug: "lenovo-thinkpad-t14",
      brand: "Lenovo",
      specs: [],
      images: [],
      isForSale: false,
      salePrice: null,
      stockSale: 0,
      isForRent: true,
      pricePerDay: 150000,
      pricePerMonth: 2200000,
      minQty: 1,
      minDurationDays: 30,
      stockTotal: 5,
      stockAvailable: 6,
      isActive: true,
    });
    expect(badStock.success).toBe(false);
  });

  it("validates stock adjustment, product images, and whitelisted settings", () => {
    expect(
      stockAdjustSchema.safeParse({
        productId: "11111111-1111-4111-8111-111111111111",
        kind: "sale",
        delta: 0,
        reason: "Restok",
      }).success
    ).toBe(false);

    expect(
      validateProductImageFile({
        name: "pic.webp",
        size: 1024,
        type: "image/webp",
      }).valid
    ).toBe(true);

    expect(
      validateProductImageFile({
        name: "bad.svg",
        size: 1024,
        type: "image/svg+xml",
      }).valid
    ).toBe(false);

    expect(validateSettingValueByKey("unknown_key", true).ok).toBe(false);
    expect(validateSettingValueByKey("admin_mfa_required", true).ok).toBe(true);
    expect(validateSettingValueByKey("low_stock_threshold", -1).ok).toBe(false);
  });

  it("enforces AAL2 in requireAdmin when admin_mfa_required is true", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u-1", email: "admin@v-com.id" } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { role: "admin", full_name: "Admin Utama" },
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { value: true } }),
          }),
        }),
      };
    });

    mockGetAal.mockResolvedValue({ data: { currentLevel: "aal1" } });
    await expect(requireAdmin({ mode: "throw" })).rejects.toThrow(
      AdminAuthError
    );

    mockGetAal.mockResolvedValue({ data: { currentLevel: "aal2" } });
    const ctx = await requireAdmin({ mode: "throw" });
    expect(ctx.aal).toBe("aal2");
    expect(ctx.role).toBe("admin");
  });

  it("maps database errors to friendly Indonesian messages", () => {
    expect(mapAdminDbError({ code: "42501" })).toContain("Akses ditolak");
    expect(
      mapAdminDbError({ code: "23505", message: "duplicate key slug" })
    ).toContain("Slug sudah digunakan");
  });

  it("blocks unenrolling last verified TOTP factor when admin_mfa_required is true", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u-1", email: "admin@v-com.id" } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { role: "admin", full_name: "Admin Utama" },
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { value: true } }),
          }),
        }),
      };
    });
    mockGetAal.mockResolvedValue({ data: { currentLevel: "aal2" } });
    mockListFactors.mockResolvedValue({
      data: { totp: [{ id: "f-1", status: "verified" }] },
      error: null,
    });

    const blocked = await adminUnenrollTotpAction("f-1");
    expect(blocked.ok).toBe(false);
    expect(mockUnenroll).not.toHaveBeenCalled();

    // Two verified factors -> allowed to remove one
    mockListFactors.mockResolvedValue({
      data: {
        totp: [
          { id: "f-1", status: "verified" },
          { id: "f-2", status: "verified" },
        ],
      },
      error: null,
    });
    mockUnenroll.mockResolvedValue({ error: null });
    const allowed = await adminUnenrollTotpAction("f-1");
    expect(allowed.ok).toBe(true);
    expect(mockUnenroll).toHaveBeenCalledWith({ factorId: "f-1" });
  });
});
