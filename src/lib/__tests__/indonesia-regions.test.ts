import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  INDONESIA_PROVINCES,
  searchIndonesiaRegions,
} from "../indonesia-regions";

describe("Indonesia 38-province nationwide region dataset (Phase 14 & 15)", () => {
  it("contains all 38 official provinces of Indonesia", () => {
    expect(INDONESIA_PROVINCES.length).toBe(38);
    expect(INDONESIA_PROVINCES.some((p) => p.name === "Banten")).toBe(true);
    expect(INDONESIA_PROVINCES.some((p) => p.name === "Papua Barat Daya")).toBe(
      true
    );
  });

  it("ships complete lazy-loaded provinces (38), regencies/cities (514), and districts (7,285)", () => {
    const dir = path.resolve(process.cwd(), "public/data/wilayah");
    const provinces = JSON.parse(
      fs.readFileSync(path.join(dir, "provinces.json"), "utf8")
    ) as Array<[string, string]>;
    expect(provinces.length).toBe(38);

    let regCount = 0;
    let distCount = 0;
    for (const [code] of provinces) {
      const chunk = JSON.parse(
        fs.readFileSync(path.join(dir, `${code}.json`), "utf8")
      ) as { r: Array<[string, string]>; d: Array<[string, string]> };
      regCount += chunk.r.length;
      distCount += chunk.d.length;
    }
    expect(regCount).toBe(514);
    expect(distCount).toBe(7285);
  });

  it("supports autocomplete search across cities and provinces", () => {
    const res = searchIndonesiaRegions("Tangerang");
    expect(res.length).toBeGreaterThan(0);
    expect(res.some((r) => r.province === "Banten")).toBe(true);
  });
});
