import { describe, expect, it } from "vitest";
import {
  MAX_RFQ_DURATION_DAYS,
  MAX_RFQ_FILE_BYTES,
  MAX_RFQ_ITEMS,
  MAX_RFQ_QTY,
  getTodayIsoDate,
  rfqSubmitSchema,
  validateRfqFile,
  validateRfqFileList,
} from "../schemas";
import {
  calculateIndicativeTotals,
  getEffectiveRfqStatus,
  getRfqStatusMeta,
} from "../utils";
import type { RfqRentalProductOption } from "../types";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function buildValidPayload() {
  return {
    items: [{ productId: VALID_UUID, quantity: 5 }],
    startDate: getTodayIsoDate(new Date()),
    durationDays: 30,
    city: "Jakarta Selatan",
    isOutsideJabodetabek: false,
    deliveryAddress: "Jl. Jend. Sudirman Kav. 10, Jakarta Selatan",
    notes: "Mohon instalasi Windows 11 Pro",
    companyName: "PT Maju Bersama",
    contactName: "Budi Santoso",
    contactEmail: "budi@majubersama.co.id",
    contactPhone: "081234567890",
    contactRole: "IT Procurement",
    companyNpwp: "",
    consentAccepted: true as const,
  };
}

describe("rfqSubmitSchema", () => {
  it("menerima payload RFQ yang valid", () => {
    const res = rfqSubmitSchema.safeParse(buildValidPayload());
    expect(res.success).toBe(true);
  });

  it("menolak tanggal mulai di masa lalu", () => {
    const res = rfqSubmitSchema.safeParse({
      ...buildValidPayload(),
      startDate: "2020-01-01",
    });
    expect(res.success).toBe(false);
  });

  it("menolak durasi di luar rentang 1..1095 hari dan quantity > 1000", () => {
    expect(
      rfqSubmitSchema.safeParse({
        ...buildValidPayload(),
        durationDays: MAX_RFQ_DURATION_DAYS + 1,
      }).success
    ).toBe(false);

    expect(
      rfqSubmitSchema.safeParse({
        ...buildValidPayload(),
        items: [{ productId: VALID_UUID, quantity: MAX_RFQ_QTY + 1 }],
      }).success
    ).toBe(false);
  });

  it("menolak lebih dari 30 item atau tanpa persetujuan data", () => {
    const tooMany = Array.from({ length: MAX_RFQ_ITEMS + 1 }, (_, i) => ({
      productId: `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`,
      quantity: 1,
    }));

    expect(
      rfqSubmitSchema.safeParse({
        ...buildValidPayload(),
        items: tooMany,
      }).success
    ).toBe(false);

    expect(
      rfqSubmitSchema.safeParse({
        ...buildValidPayload(),
        consentAccepted: false,
      }).success
    ).toBe(false);
  });
});

describe("validateRfqFile & validateRfqFileList", () => {
  it("menerima PDF, JPG, PNG <= 5 MB", () => {
    expect(
      validateRfqFile({
        name: "po-perusahaan.pdf",
        size: 1024 * 500,
        type: "application/pdf",
      }).valid
    ).toBe(true);
  });

  it("menolak file > 5 MB, tipe MIME tidak valid, ekstensi tidak cocok, dan > 3 file", () => {
    expect(
      validateRfqFile({
        name: "besar.pdf",
        size: MAX_RFQ_FILE_BYTES + 1,
        type: "application/pdf",
      }).valid
    ).toBe(false);

    expect(
      validateRfqFile({
        name: "script.exe",
        size: 1024,
        type: "application/x-msdownload",
      }).valid
    ).toBe(false);

    expect(
      validateRfqFile({
        name: "palsu.png",
        size: 1024,
        type: "application/pdf",
      }).valid
    ).toBe(false);

    expect(
      validateRfqFileList([
        { name: "1.pdf", size: 100, type: "application/pdf" },
        { name: "2.pdf", size: 100, type: "application/pdf" },
        { name: "3.pdf", size: 100, type: "application/pdf" },
        { name: "4.pdf", size: 100, type: "application/pdf" },
      ]).valid
    ).toBe(false);
  });
});

describe("rfq status & indicative totals utils", () => {
  it("mendeteksi status kedaluwarsa untuk penawaran quoted yang melewati quoteValidUntil", () => {
    expect(
      getEffectiveRfqStatus("quoted", "2020-01-01", new Date("2026-12-05"))
    ).toBe("expired");
    expect(
      getEffectiveRfqStatus("quoted", "2099-12-31", new Date("2026-12-05"))
    ).toBe("quoted");
    expect(getRfqStatusMeta("accepted").badgeVariant).toBe("success");
    expect(getRfqStatusMeta("cancelled").badgeVariant).toBe("outline");
  });

  it("menghitung estimasi indikatif harian dan bulanan", () => {
    const map = new Map<string, RfqRentalProductOption>([
      [
        VALID_UUID,
        {
          id: VALID_UUID,
          slug: "thinkpad-t14",
          name: "ThinkPad T14",
          brand: "Lenovo",
          pricePerDay: 50000,
          pricePerMonth: 650000,
          minQty: 5,
          minDurationDays: 30,
        },
      ],
    ]);

    const totals = calculateIndicativeTotals(
      [{ productId: VALID_UUID, quantity: 10 }],
      map,
      60
    );

    expect(totals.totalUnits).toBe(10);
    expect(totals.dailyTotal).toBe(500000);
    expect(totals.monthlyTotal).toBe(6500000);
    expect(totals.estimatedPeriodTotal).toBe(13000000);
    expect(totals.requiredMinDurationDays).toBe(30);
  });
});
