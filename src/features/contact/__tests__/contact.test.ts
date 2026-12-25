import { describe, expect, it } from "vitest";
import { contactMessageSchema } from "../schemas";

describe("Contact message schema", () => {
  it("accepts a valid contact submission", () => {
    expect(
      contactMessageSchema.safeParse({
        name: "Rina Wijaya",
        email: "rina@perusahaan.co.id",
        phone: "081234567890",
        company: "PT Contoh Maju",
        subject: "Pertanyaan Sewa 20 Laptop",
        message: "Halo tim Via Computama, kami ingin berdiskusi mengenai sewa 20 laptop untuk proyek 6 bulan.",
        startedAt: Date.now() - 5000,
      }).success
    ).toBe(true);
  });

  it("rejects short messages and invalid emails", () => {
    expect(
      contactMessageSchema.safeParse({
        name: "Rina",
        email: "not-an-email",
        subject: "Halo",
        message: "Terlalu pendek",
        startedAt: Date.now() - 5000,
      }).success
    ).toBe(false);

    expect(
      contactMessageSchema.safeParse({
        name: "Rina",
        email: "rina@example.com",
        subject: "Test",
        message: "12345",
        startedAt: Date.now() - 5000,
      }).success
    ).toBe(false);
  });
});
