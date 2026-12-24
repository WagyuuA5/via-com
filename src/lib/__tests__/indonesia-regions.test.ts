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

  it("validates all 38 province JSON chunks (514 regencies/cities, 7,285 districts) with matching codes", () => {
    const dir = path.resolve(process.cwd(), "public/data/wilayah");
    const provinces = JSON.parse(
      fs.readFileSync(path.join(dir, "provinces.json"), "utf8")
    ) as Array<[string, string]>;
    expect(provinces.length).toBe(38);

    // Pastikan setiap kode di INDONESIA_PROVINCES punya berkas JSON valid
    const provCodes = new Set(provinces.map(([code]) => code));
    for (const prov of INDONESIA_PROVINCES) {
      expect(provCodes.has(prov.code), `Missing province file for ${prov.code} ${prov.name}`).toBe(true);
    }

    let regCount = 0;
    let distCount = 0;
    for (const [code] of provinces) {
      const filePath = path.join(dir, `${code}.json`);
      expect(fs.existsSync(filePath), `File not found: ${filePath}`).toBe(true);
      const raw = fs.readFileSync(filePath, "utf8");
      expect(raw.trim().length).toBeGreaterThan(0);

      const chunk = JSON.parse(raw) as {
        r: Array<[string, string]>;
        d: Array<[string, string]>;
      };
      expect(Array.isArray(chunk.r)).toBe(true);
      expect(Array.isArray(chunk.d)).toBe(true);
      expect(chunk.r.length).toBeGreaterThan(0);
      expect(chunk.d.length).toBeGreaterThan(0);

      const regCodeSet = new Set(chunk.r.map(([rCode]) => rCode));
      for (const [dCode, dName] of chunk.d) {
        const parentReg = dCode.slice(0, 5);
        expect(regCodeSet.has(parentReg), `Orphan district ${dCode} (${dName})`).toBe(true);
        expect(dName.trim().length).toBeGreaterThan(0);
      }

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
