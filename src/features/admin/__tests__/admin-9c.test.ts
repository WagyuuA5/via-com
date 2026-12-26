import { describe, expect, it } from "vitest";
import { buildCsvDocument } from "../csv";
import {
  buildAnonymizeConfirmPhrase,
  canTransitionTicketStatus,
  computeWarrantyEndDateJakarta,
  postUpsertSchema,
  reportRangeSchema,
  serviceEstimateSchema,
  validateWarrantySerial,
  verifyExportPayloadClean,
} from "../schemas-9c";

describe("Phase 9C domain validators & helpers", () => {
  it("enforces ticket status transition matrix and blocks repairing while estimate is proposed", () => {
    expect(canTransitionTicketStatus("open", "diagnosing").allowed).toBe(true);
    expect(canTransitionTicketStatus("open", "done").allowed).toBe(false);
    expect(canTransitionTicketStatus("closed", "open").allowed).toBe(false);
    expect(canTransitionTicketStatus("cancelled", "diagnosing").allowed).toBe(false);
    expect(
      canTransitionTicketStatus("diagnosing", "repairing", "proposed").allowed,
    ).toBe(false);
    expect(
      canTransitionTicketStatus("diagnosing", "repairing", "approved").allowed,
    ).toBe(true);
    expect(
      canTransitionTicketStatus("diagnosing", "repairing", "none").allowed,
    ).toBe(true);
  });

  it("validates service estimate schema", () => {
    expect(
      serviceEstimateSchema.safeParse({
        ticketId: "11111111-1111-4111-8111-111111111111",
        amount: 450000,
        note: "Ganti baterai",
        validUntil: "2026-12-20",
      }).success,
    ).toBe(true);
    expect(
      serviceEstimateSchema.safeParse({
        ticketId: "11111111-1111-4111-8111-111111111111",
        amount: -100,
      }).success,
    ).toBe(false);
  });

  it("validates warranty serials and computes end-of-month dates accurately", () => {
    expect(validateWarrantySerial("VCOM-2026-0001")).toBe(true);
    expect(validateWarrantySerial("ab")).toBe(false);
    expect(validateWarrantySerial("BAD SERIAL!")).toBe(false);

    // End-of-month clamping (Jan 31 + 1 month -> Feb 28 / Feb 29 leap year)
    expect(computeWarrantyEndDateJakarta("2026-01-31", 1)).toBe("2026-02-28");
    expect(computeWarrantyEndDateJakarta("2024-01-31", 1)).toBe("2024-02-29");
    expect(computeWarrantyEndDateJakarta("2026-03-31", 12)).toBe("2027-03-31");
  });

  it("builds anonymization phrase and verifies export payload excludes forbidden fields", () => {
    expect(
      buildAnonymizeConfirmPhrase("a1b2c3d4-1111-4111-8111-111111111111"),
    ).toBe("ANONIMISASI A1B2C3D4");

    const clean = verifyExportPayloadClean({
      user_id: "u1",
      profile: { full_name: "Budi" },
      service_tickets: [{ events: [{ note: "Ok", is_internal: false }] }],
    });
    expect(clean.ok).toBe(true);

    const leaked = verifyExportPayloadClean({
      internal_notes: [{ note: "secret" }],
      service_tickets: [{ events: [{ note: "internal", is_internal: true }] }],
    });
    expect(leaked.ok).toBe(false);
    expect(leaked.forbiddenFound.length).toBeGreaterThanOrEqual(2);
  });

  it("validates blog post slug and SEO length limits", () => {
    const ok = postUpsertSchema.safeParse({
      locale: "id",
      slug: "tips-sewa-laptop-korporat",
      title: "Tips Sewa Laptop Korporat",
      excerpt: "Panduan ringkas memilih laptop sewa untuk kebutuhan tim.",
      content_md: "Konten lengkap minimal dua puluh karakter untuk pengujian.",
      status: "draft",
      seo_title: "Tips Sewa Laptop",
      seo_description: "Panduan ringkas memilih laptop sewa.",
    });
    expect(ok.success).toBe(true);

    const badSeo = postUpsertSchema.safeParse({
      locale: "id",
      slug: "tips-sewa",
      title: "Tips Sewa Laptop Korporat",
      excerpt: "Panduan ringkas memilih laptop sewa untuk kebutuhan tim.",
      content_md: "Konten lengkap minimal dua puluh karakter untuk pengujian.",
      status: "published",
      seo_title: "x".repeat(71),
    });
    expect(badSeo.success).toBe(false);
  });

  it("validates report range <= 366 days and CSV injection protection on reports", () => {
    expect(
      reportRangeSchema.safeParse({ from: "2026-01-01", to: "2026-12-31" }).success,
    ).toBe(true);
    expect(
      reportRangeSchema.safeParse({ from: "2025-01-01", to: "2026-12-31" }).success,
    ).toBe(false);

    const csv = buildCsvDocument(
      ["Produk", "Revenue"],
      [["=HYPERLINK(\"http://evil\")", "100000"]],
    );
    expect(csv).toContain("'=HYPERLINK");
  });
});
