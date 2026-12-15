import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPERATING_HOURS,
  detectLocaleLeakage,
  formatOpeningHoursSchema,
  formatOperatingHours,
  normalizeOperatingHours,
} from "../operating-hours";
import { operatingHoursSchema } from "../operating-hours-schema";

describe("operating-hours (Phase 12 Part 1.1)", () => {
  it("formats weekday range in Indonesian and English", () => {
    expect(formatOperatingHours(DEFAULT_OPERATING_HOURS, "id")).toBe(
      "Senin - Jumat, 08.30 - 17.30 WIB"
    );
    expect(formatOperatingHours(DEFAULT_OPERATING_HOURS, "en")).toBe(
      "Monday - Friday, 08:30 - 17:30 WIB"
    );
  });

  it("formats single day and non-contiguous days cleanly in both locales", () => {
    const single = {
      days: [6],
      open: "09:00",
      close: "15:00",
      timezone: "Asia/Jakarta",
    };
    expect(formatOperatingHours(single, "id")).toBe("Sabtu, 09.00 - 15.00 WIB");
    expect(formatOperatingHours(single, "en")).toBe(
      "Saturday, 09:00 - 15:00 WIB"
    );

    const split = {
      days: [1, 2, 3, 5],
      open: "08:00",
      close: "17:00",
      timezone: "Asia/Makassar",
    };
    expect(formatOperatingHours(split, "id")).toBe(
      "Senin - Rabu, Jumat, 08.00 - 17.00 WITA"
    );
    expect(formatOperatingHours(split, "en")).toBe(
      "Monday - Wednesday, Friday, 08:00 - 17:00 WITA"
    );
  });

  it("formats Schema.org openingHours", () => {
    expect(formatOpeningHoursSchema(DEFAULT_OPERATING_HOURS)).toEqual([
      "Mo-Fr 08:30-17:30",
    ]);
    expect(
      formatOpeningHoursSchema({
        days: [1, 2, 3, 6],
        open: "09:00",
        close: "18:00",
        timezone: "Asia/Jakarta",
      })
    ).toEqual(["Mo-We 09:00-18:00", "Sa 09:00-18:00"]);
  });

  it("falls back safely on invalid raw values and validates via Zod", () => {
    expect(normalizeOperatingHours("Senin - Jumat")).toEqual(
      DEFAULT_OPERATING_HOURS
    );
    expect(operatingHoursSchema.safeParse(DEFAULT_OPERATING_HOURS).success).toBe(
      true
    );
    expect(
      operatingHoursSchema.safeParse({
        ...DEFAULT_OPERATING_HOURS,
        open: "18:00",
        close: "08:00",
      }).success
    ).toBe(false);
  });

  it("detects Indonesian/English day name leakage accurately", () => {
    expect(
      detectLocaleLeakage("Monday - Friday, 08:30 - 17:30 WIB", "en")
    ).toEqual([]);
    expect(
      detectLocaleLeakage("Senin - Jumat, 08.30 - 17.30 WIB", "en")
    ).toEqual(["Senin", "Jumat"]);
    expect(
      detectLocaleLeakage("Senin - Jumat, 08.30 - 17.30 WIB", "id")
    ).toEqual([]);
    expect(
      detectLocaleLeakage("Open Monday to Friday", "id")
    ).toEqual(["Monday", "Friday"]);
  });
});
