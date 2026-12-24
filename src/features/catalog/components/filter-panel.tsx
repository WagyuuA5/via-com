"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type {
  CatalogFilterOptions,
  CatalogFilterParams,
  StockFilterOption,
} from "../types";
import { buildCatalogUrl } from "../utils";

type FilterPanelProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
  options: CatalogFilterOptions;
  onApplied?: () => void;
};

function parseMulti(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Panel Filter Katalog (Bagian 8.4):
 * - Kotak pilihan kategori & merek yang bisa dicari, multi-pilih, menampilkan jumlah produk per pilihan
 * - Daftar panjang bisa digulir (max-h-48 overflow-y-auto) tanpa batas jumlah
 * - Di HP tampil dalam FilterSheet (panel bawah)
 */
export function FilterPanel({
  basePath,
  filters,
  options,
  onApplied,
}: FilterPanelProps) {
  const t = useTranslations("catalog");
  const router = useRouter();

  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    parseMulti(filters.kategori)
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>(() =>
    parseMulti(filters.brand)
  );
  const [catQuery, setCatQuery] = useState("");
  const [brandQuery, setBrandQuery] = useState("");
  const [hargaMin, setHargaMin] = useState(
    filters.hargaMin !== undefined ? String(filters.hargaMin) : ""
  );
  const [hargaMaks, setHargaMaks] = useState(
    filters.hargaMaks !== undefined ? String(filters.hargaMaks) : ""
  );
  const [stok, setStok] = useState<StockFilterOption>(filters.stok);

  const toggleItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const visibleCategories = options.categories.filter((c) =>
    c.name.toLowerCase().includes(catQuery.trim().toLowerCase())
  );
  const visibleBrands = options.brands.filter((b) =>
    b.toLowerCase().includes(brandQuery.trim().toLowerCase())
  );

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const minNum = hargaMin.trim() ? Number(hargaMin) : undefined;
    const maxNum = hargaMaks.trim() ? Number(hargaMaks) : undefined;

    router.push(
      buildCatalogUrl(basePath, {
        ...filters,
        kategori: selectedCategories.join(","),
        brand: selectedBrands.join(","),
        hargaMin:
          minNum !== undefined && Number.isFinite(minNum) ? minNum : undefined,
        hargaMaks:
          maxNum !== undefined && Number.isFinite(maxNum) ? maxNum : undefined,
        stok,
        halaman: 1,
      })
    );
    onApplied?.();
  };

  const handleReset = () => {
    setSelectedCategories([]);
    setSelectedBrands([]);
    setCatQuery("");
    setBrandQuery("");
    setHargaMin("");
    setHargaMaks("");
    setStok("semua");
    router.push(basePath);
    onApplied?.();
  };

  return (
    <form onSubmit={handleApply} className="space-y-5">
      {/* Multi-pilih Kategori yang bisa dicari */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="filter-cat-search">{t("categoryLabel")}</Label>
          {selectedCategories.length > 0 ? (
            <span className="text-xs font-semibold text-[#0A3D91]">
              {selectedCategories.length} dipilih
            </span>
          ) : null}
        </div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="filter-cat-search"
            value={catQuery}
            onChange={(e) => setCatQuery(e.target.value)}
            placeholder={t("allCategories")}
            className="h-9 pl-8 text-xs"
          />
        </div>
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border bg-white p-2">
          {visibleCategories.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">—</p>
          ) : (
            visibleCategories.map((cat) => {
              const checked = selectedCategories.includes(cat.slug);
              return (
                <label
                  key={cat.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#F5F8FD]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedCategories((prev) =>
                          toggleItem(prev, cat.slug)
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-border accent-[#0A3D91]"
                    />
                    <span className="truncate font-medium text-[#0B1220]">
                      {cat.name}
                    </span>
                  </span>
                  {typeof cat.count === "number" ? (
                    <span className="shrink-0 rounded-full bg-[#F5F8FD] px-1.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                      {cat.count}
                    </span>
                  ) : null}
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Multi-pilih Merek yang bisa dicari */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="filter-brand-search">{t("brandLabel")}</Label>
          {selectedBrands.length > 0 ? (
            <span className="text-xs font-semibold text-[#0A3D91]">
              {selectedBrands.length} dipilih
            </span>
          ) : null}
        </div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="filter-brand-search"
            value={brandQuery}
            onChange={(e) => setBrandQuery(e.target.value)}
            placeholder={t("allBrands")}
            className="h-9 pl-8 text-xs"
          />
        </div>
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border bg-white p-2">
          {visibleBrands.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">—</p>
          ) : (
            visibleBrands.map((b) => {
              const checked = selectedBrands.includes(b);
              const count = options.brandCounts?.[b];
              return (
                <label
                  key={b}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#F5F8FD]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedBrands((prev) => toggleItem(prev, b))
                      }
                      className="h-3.5 w-3.5 rounded border-border accent-[#0A3D91]"
                    />
                    <span className="truncate font-medium text-[#0B1220]">
                      {b}
                    </span>
                  </span>
                  {typeof count === "number" ? (
                    <span className="shrink-0 rounded-full bg-[#F5F8FD] px-1.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                      {count}
                    </span>
                  ) : null}
                </label>
              );
            })
          )}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>{t("priceRangeLabel")}</Label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            value={hargaMin}
            onChange={(e) => setHargaMin(e.target.value)}
            placeholder={t("priceMinPlaceholder")}
            aria-label={t("priceMinPlaceholder")}
          />
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            value={hargaMaks}
            onChange={(e) => setHargaMaks(e.target.value)}
            placeholder={t("priceMaxPlaceholder")}
            aria-label={t("priceMaxPlaceholder")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("stockLabel")}</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={stok === "semua" ? "primary" : "outline"}
            size="sm"
            onClick={() => setStok("semua")}
          >
            {t("stockAll")}
          </Button>
          <Button
            type="button"
            variant={stok === "tersedia" ? "primary" : "outline"}
            size="sm"
            onClick={() => setStok("tersedia")}
          >
            {t("stockAvailableOnly")}
          </Button>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="submit" variant="primary" size="md" className="flex-1">
          {t("applyFilter")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={handleReset}
        >
          {t("resetFilter")}
        </Button>
      </div>
    </form>
  );
}
