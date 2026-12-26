import { describe, expect, it } from "vitest";
import { parseCatalogSearchParams } from "../schemas";
import { buildCatalogUrl, formatRupiah, getStockStatus } from "../utils";

describe("parseCatalogSearchParams", () => {
  it("mengembalikan default untuk parameter kosong", () => {
    expect(parseCatalogSearchParams({})).toEqual({
      q: "",
      kategori: "",
      brand: "",
      tipe: "",
      cpu: "",
      ram: "",
      storage: "",
      display: "",
      hargaMin: undefined,
      hargaMaks: undefined,
      stok: "semua",
      urut: "terbaru",
      halaman: 1,
    });
  });

  it("menjatuhkan parameter tidak valid/ngawur ke default tanpa melempar error", () => {
    const parsed = parseCatalogSearchParams({
      q: ["thinkpad", "ignored"],
      hargaMin: "-500",
      hargaMaks: "bukan-angka",
      stok: "ilegal",
      urut: "acak",
      halaman: "-3",
    });

    expect(parsed).toEqual({
      q: "thinkpad",
      kategori: "",
      brand: "",
      tipe: "",
      cpu: "",
      ram: "",
      storage: "",
      display: "",
      hargaMin: undefined,
      hargaMaks: undefined,
      stok: "semua",
      urut: "terbaru",
      halaman: 1,
    });
  });

  it("menukar hargaMin dan hargaMaks bila terbalik", () => {
    const parsed = parseCatalogSearchParams({
      hargaMin: "1500000",
      hargaMaks: "500000",
    });
    expect(parsed.hargaMin).toBe(500000);
    expect(parsed.hargaMaks).toBe(1500000);
  });
});

describe("catalog utils", () => {
  it("memformat Rupiah memakai Intl.NumberFormat id-ID", () => {
    const formatted = formatRupiah(650000);
    expect(formatted).toContain("Rp");
    expect(formatted).toContain("650.000");
    expect(formatRupiah(-100)).toContain("0");
  });

  it("menentukan status stok tanpa membocorkan angka persis", () => {
    expect(getStockStatus("rent", false, true, 10)).toBe("available");
    expect(getStockStatus("rent", false, true, 4)).toBe("limited");
    expect(getStockStatus("rent", false, true, 0)).toBe("out_of_stock");
    expect(getStockStatus("buy", true, false, 0)).toBe("out_of_stock");
    expect(getStockStatus("buy", true, false, 10)).toBe("available");
  });

  it("membangun URL katalog bersih tanpa parameter default", () => {
    expect(
      buildCatalogUrl("/sewa", {
        q: "ThinkPad",
        urut: "terbaru",
        stok: "semua",
        halaman: 1,
      })
    ).toBe("/sewa?q=ThinkPad");
  });
});
