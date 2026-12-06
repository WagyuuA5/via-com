import { describe, expect, it } from "vitest";
import { manualTransferProvider } from "../payment/manual-transfer";
import {
  MAX_PROOF_FILE_BYTES,
  addressSchema,
  validatePaymentProofFile,
} from "../schemas";
import { getShippingQuote } from "../shipping";
import type { DeliveryZoneOption } from "../types";
import {
  calculateOrderTotal,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "../utils";

const SAMPLE_ZONES: DeliveryZoneOption[] = [
  {
    id: "z-1",
    city: "Jakarta Selatan",
    district: "Kebayoran Baru",
    province: "DKI Jakarta",
    baseFee: 35000,
    etaDaysMin: 1,
    etaDaysMax: 1,
  },
];

describe("orders pricing & shipping quote", () => {
  it("menghitung total pesanan termasuk ongkir dan kode unik", () => {
    expect(calculateOrderTotal(15000000, 35000, 412)).toBe(15035412);
    expect(calculateOrderTotal(-100, 0, 1200)).toBe(999);
  });

  it("mengembalikan quote ongkir untuk area Jabodetabek dan false untuk luar zona", () => {
    const ok = getShippingQuote(
      "jakarta selatan",
      "Kebayoran Baru",
      SAMPLE_ZONES
    );
    expect(ok.supported).toBe(true);
    expect(ok.fee).toBe(35000);

    const outside = getShippingQuote("Bandung", "Coblong", SAMPLE_ZONES);
    expect(outside.supported).toBe(false);
    expect(outside.fee).toBeNull();
  });

  it("menyediakan instruksi transfer bank manual dari PaymentProvider", () => {
    const inst = manualTransferProvider.getInstructions({
      total: 10035123,
      paymentCode: 123,
      expiresAt: "2026-12-07T00:00:00Z",
    });
    expect(inst.providerId).toBe("manual-transfer");
    expect(inst.amountToPay).toBe(10035123);
    expect(inst.uniqueCode).toBe(123);
  });
});

describe("addressSchema & validatePaymentProofFile", () => {
  it("memvalidasi alamat lengkap dan menolak kode pos tidak 5 digit", () => {
    expect(
      addressSchema.safeParse({
        label: "Kantor",
        recipient: "Budi Santoso",
        phone: "081234567890",
        street: "Jl. Senopati No. 12, Kebayoran Baru",
        city: "Jakarta Selatan",
        district: "Kebayoran Baru",
        province: "DKI Jakarta",
        postalCode: "12190",
      }).success
    ).toBe(true);

    expect(
      addressSchema.safeParse({
        label: "Kantor",
        recipient: "Budi",
        phone: "081234567890",
        street: "Jl. Senopati No. 12",
        city: "Jakarta Selatan",
        district: "Kebayoran Baru",
        province: "DKI Jakarta",
        postalCode: "123",
      }).success
    ).toBe(false);
  });

  it("menolak bukti transfer > 5MB, MIME salah, dan ekstensi tidak cocok", () => {
    expect(
      validatePaymentProofFile({
        name: "bukti.jpg",
        size: 200_000,
        type: "image/jpeg",
      }).valid
    ).toBe(true);

    expect(
      validatePaymentProofFile({
        name: "besar.png",
        size: MAX_PROOF_FILE_BYTES + 1,
        type: "image/png",
      }).valid
    ).toBe(false);

    expect(
      validatePaymentProofFile({
        name: "hack.exe",
        size: 1024,
        type: "application/octet-stream",
      }).valid
    ).toBe(false);
  });

  it("memetakan status pesanan dan pembayaran ke label & badge", () => {
    expect(getOrderStatusMeta("delivered").badgeVariant).toBe("success");
    expect(getPaymentStatusMeta("proof_submitted").badgeVariant).toBe("default");
    expect(getPaymentStatusMeta("failed").badgeVariant).toBe("destructive");
  });
});
