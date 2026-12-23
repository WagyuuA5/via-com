import { describe, expect, it } from "vitest";
import {
  INDONESIA_PROVINCES,
  INDONESIA_REGIONS_META,
  MAX_SHIPPING_APPEALS,
  searchIndonesiaRegions,
} from "../indonesia-regions";

describe("Indonesia 38-province dataset & search (Phase 14 Step 5)", () => {
  it("contains all 38 official provinces including new Papua provinces", () => {
    expect(INDONESIA_PROVINCES).toHaveLength(38);
    expect(INDONESIA_REGIONS_META.provinceCount).toBe(38);
    expect(INDONESIA_REGIONS_META.license).toBe("MIT");

    const names = INDONESIA_PROVINCES.map((p) => p.name);
    expect(names).toContain("Banten");
    expect(names).toContain("Papua Selatan");
    expect(names).toContain("Papua Tengah");
    expect(names).toContain("Papua Pegunungan");
    expect(names).toContain("Papua Barat Daya");
  });

  it("returns matching cities and provinces for autocomplete queries", () => {
    const tangerang = searchIndonesiaRegions("tangerang");
    expect(tangerang.some((r) => r.city === "Kota Tangerang")).toBe(true);

    const sorong = searchIndonesiaRegions("sorong");
    expect(sorong.some((r) => r.province === "Papua Barat Daya")).toBe(true);

    expect(searchIndonesiaRegions("a")).toEqual([]);
    expect(MAX_SHIPPING_APPEALS).toBe(3);
  });
});
