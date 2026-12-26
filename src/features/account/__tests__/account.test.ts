import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  getPrivacyStatusMeta,
  profileUpdateSchema,
} from "../schemas";

describe("Account profile & privacy schemas", () => {
  it("validates profile fields and length bounds", () => {
    expect(
      profileUpdateSchema.safeParse({
        fullName: "Budi Santoso",
        phone: "081234567890",
        companyName: "PT Nusantara Digital",
        jobTitle: "IT Manager",
      }).success
    ).toBe(true);

    expect(
      profileUpdateSchema.safeParse({
        fullName: "A",
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        fullName: "Valid Name",
        jobTitle: "X".repeat(101),
      }).success
    ).toBe(false);
  });

  it("enforces password confirmation and different new password", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword123",
        newPassword: "NewPassword456",
        confirmPassword: "NewPassword456",
      }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "SamePassword123",
        newPassword: "SamePassword123",
        confirmPassword: "SamePassword123",
      }).success
    ).toBe(false);
  });

  it("maps privacy request statuses consistently", () => {
    expect(getPrivacyStatusMeta("open").variant).toBe("secondary");
    expect(getPrivacyStatusMeta("in_review").variant).toBe("default");
    expect(getPrivacyStatusMeta("done").variant).toBe("success");
    expect(getPrivacyStatusMeta("rejected").variant).toBe("destructive");
  });
});
