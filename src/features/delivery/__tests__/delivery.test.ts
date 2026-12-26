import { describe, expect, it } from "vitest";
import {
  coordinatesSchema,
  isInsideRoughJabodetabek,
  validateDeliveryPreferenceDate,
} from "../schemas";
import type { DeliveryZoneGeo } from "../types";
import {
  buildOpenStreetMapUrl,
  evaluateCoverage,
  normalizeZoneName,
} from "../utils";

const SAMPLE_ZONES: DeliveryZoneGeo[] = [
  {
    id: "z-1",
    province: "DKI Jakarta",
    city: "Jakarta Selatan",
    district: "Kebayoran Baru",
    baseFee: 35000,
    etaDaysMin: 1,
    etaDaysMax: 1,
    latitude: -6.2442,
    longitude: 106.7981,
    displayLabel: null,
  },
  {
    id: "z-2",
    province: "Banten",
    city: "Kota Tangerang Selatan",
    district: "Serpong",
    baseFee: 55000,
    etaDaysMin: 1,
    etaDaysMax: 2,
    latitude: -6.3014,
    longitude: 106.6647,
    displayLabel: null,
  },
];

describe("Delivery coverage, coordinates, and preference schedule", () => {
  it("normalizes whitespace and casing for zone matching", () => {
    expect(normalizeZoneName("  Jakarta   Selatan ")).toBe("jakarta selatan");
  });

  it("evaluates 3 coverage states accurately using getShippingQuote", () => {
    const covered = evaluateCoverage(
      "Jakarta Selatan",
      "Kebayoran Baru",
      SAMPLE_ZONES
    );
    expect(covered.status).toBe("covered");
    if (covered.status === "covered") {
      expect(covered.fee).toBe(35000);
      expect(covered.etaDaysMin).toBe(1);
    }

    const needsConfirm = evaluateCoverage(
      "Jakarta Selatan",
      "Jagakarsa",
      SAMPLE_ZONES
    );
    expect(needsConfirm.status).toBe("needs_confirmation");

    const outside = evaluateCoverage("Bandung", "Coblong", SAMPLE_ZONES);
    expect(outside.status).toBe("outside");
  });

  it("validates coordinates range and rough Jabodetabek bounding box", () => {
    expect(
      coordinatesSchema.safeParse({ latitude: -6.2442, longitude: 106.7981 })
        .success
    ).toBe(true);
    expect(
      coordinatesSchema.safeParse({ latitude: 95, longitude: 106.7981 }).success
    ).toBe(false);
    expect(
      coordinatesSchema.safeParse({ latitude: -6.2, longitude: 200 }).success
    ).toBe(false);

    expect(isInsideRoughJabodetabek(-6.2442, 106.7981)).toBe(true);
    expect(isInsideRoughJabodetabek(-7.2575, 112.7521)).toBe(false); // Surabaya
  });

  it("validates delivery preference date bounds and rejects Sundays", () => {
    // Fixed reference: Wednesday 2026-06-10 04:00 UTC (= 11:00 WIB)
    const refNow = new Date("2026-06-10T04:00:00Z");

    // Same day (H+0) -> rejected
    expect(validateDeliveryPreferenceDate("2026-06-10", 1, refNow).valid).toBe(
      false
    );
    // Thursday 2026-06-11 (H+1) -> valid
    expect(validateDeliveryPreferenceDate("2026-06-11", 1, refNow).valid).toBe(
      true
    );
    // Sunday 2026-06-14 -> rejected (closed day)
    expect(validateDeliveryPreferenceDate("2026-06-14", 1, refNow).valid).toBe(
      false
    );
    // Beyond 30 days (2026-07-15) -> rejected
    expect(validateDeliveryPreferenceDate("2026-07-15", 1, refNow).valid).toBe(
      false
    );
  });

  it("builds valid OpenStreetMap external map links", () => {
    const url = buildOpenStreetMapUrl(-6.2442, 106.7981);
    expect(url).toContain("https://www.openstreetmap.org/?mlat=-6.244200");
    expect(url).toContain("mlon=106.798100");
  });
});
