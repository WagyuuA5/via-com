import { describe, expect, it } from "vitest";
import {
  createTicketSchema,
  getTicketStatusMeta,
  MAX_SERVICE_PHOTO_BYTES,
  validateServicePhotoFile,
} from "../schemas";

describe("Service ticket schemas, photo validation, and status labels", () => {
  const baseValid = {
    ticketType: "service" as const,
    deviceType: "Laptop",
    brand: "Lenovo",
    model: "ThinkPad T14 Gen 4",
    serialNumber: "DEMO-SN-1001",
    category: "baterai_pengisian" as const,
    issueDescription:
      "Baterai tidak mengisi daya saat charger terhubung selama 2 hari terakhir.",
    contactName: "Budi Santoso",
    contactPhone: "081234567890",
    pickupMethod: "antar_sendiri" as const,
    consentAccepted: true as const,
  };

  it("accepts a valid regular service ticket", () => {
    expect(createTicketSchema.safeParse(baseValid).success).toBe(true);
  });

  it("rejects short issue description (<20 chars) and warranty_claim without warrantyId", () => {
    expect(
      createTicketSchema.safeParse({
        ...baseValid,
        issueDescription: "Mati total",
      }).success
    ).toBe(false);

    expect(
      createTicketSchema.safeParse({
        ...baseValid,
        ticketType: "warranty_claim",
        warrantyId: null,
      }).success
    ).toBe(false);

    expect(
      createTicketSchema.safeParse({
        ...baseValid,
        pickupMethod: "jemput",
        addressId: null,
      }).success
    ).toBe(false);
  });

  it("validates service photos (MIME, extension match, and 5 MB size cap)", () => {
    expect(
      validateServicePhotoFile({
        name: "photo.jpg",
        size: 1024 * 500,
        type: "image/jpeg",
      }).valid
    ).toBe(true);

    expect(
      validateServicePhotoFile({
        name: "photo.webp",
        size: 1024 * 200,
        type: "image/webp",
      }).valid
    ).toBe(true);

    expect(
      validateServicePhotoFile({
        name: "doc.pdf",
        size: 1024,
        type: "application/pdf",
      }).valid
    ).toBe(false);

    expect(
      validateServicePhotoFile({
        name: "huge.png",
        size: MAX_SERVICE_PHOTO_BYTES + 1,
        type: "image/png",
      }).valid
    ).toBe(false);

    expect(
      validateServicePhotoFile({
        name: "spoofed.png",
        size: 1024,
        type: "image/jpeg",
      }).valid
    ).toBe(false);
  });

  it("maps every ticket status to a consistent Indonesian label and badge variant", () => {
    expect(getTicketStatusMeta("open").labelId).toBe("Menunggu");
    expect(getTicketStatusMeta("diagnosing").labelId).toBe("Diagnosis");
    expect(getTicketStatusMeta("waiting_parts").variant).toBe("warning");
    expect(getTicketStatusMeta("done").variant).toBe("success");
    expect(getTicketStatusMeta("cancelled").variant).toBe("destructive");
  });
});
