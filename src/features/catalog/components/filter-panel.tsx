"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export function FilterPanel({
  basePath,
  filters,
  options,
  onApplied,
}: FilterPanelProps) {
  const t = useTranslations("catalog");
  const router = useRouter();

  const [kategori, setKategori] = useState(filters.kategori || "__all__");
  const [brand, setBrand] = useState(filters.brand || "__all__");
  const [hargaMin, setHargaMin] = useState(
    filters.hargaMin !== undefined ? String(filters.hargaMin) : ""
  );
  const [hargaMaks, setHargaMaks] = useState(
    filters.hargaMaks !== undefined ? String(filters.hargaMaks) : ""
  );
  const [stok, setStok] = useState<StockFilterOption>(filters.stok);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const minNum = hargaMin.trim() ? Number(hargaMin) : undefined;
    const maxNum = hargaMaks.trim() ? Number(hargaMaks) : undefined;

    router.push(
      buildCatalogUrl(basePath, {
        ...filters,
        kategori: kategori === "__all__" ? "" : kategori,
        brand: brand === "__all__" ? "" : brand,
        hargaMin: minNum !== undefined && Number.isFinite(minNum) ? minNum : undefined,
        hargaMaks: maxNum !== undefined && Number.isFinite(maxNum) ? maxNum : undefined,
        stok,
        halaman: 1,
      })
    );
    onApplied?.();
  };

  const handleReset = () => {
    setKategori("__all__");
    setBrand("__all__");
    setHargaMin("");
    setHargaMaks("");
    setStok("semua");
    router.push(basePath);
    onApplied?.();
  };

  return (
    <form onSubmit={handleApply} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="filter-category">{t("categoryLabel")}</Label>
        <Select value={kategori} onValueChange={setKategori}>
          <SelectTrigger id="filter-category">
            <SelectValue placeholder={t("allCategories")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t("allCategories")}</SelectItem>
            {options.categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.slug}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="filter-brand">{t("brandLabel")}</Label>
        <Select value={brand} onValueChange={setBrand}>
          <SelectTrigger id="filter-brand">
            <SelectValue placeholder={t("allBrands")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t("allBrands")}</SelectItem>
            {options.brands.map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
        <Label htmlFor="filter-stock">{t("stockLabel")}</Label>
        <Select
          value={stok}
          onValueChange={(val) => setStok(val as StockFilterOption)}
        >
          <SelectTrigger id="filter-stock">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">{t("stockAll")}</SelectItem>
            <SelectItem value="tersedia">{t("stockAvailableOnly")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <Button type="submit" variant="primary" size="sm" className="w-full">
          {t("applyFilter")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleReset}
          className="w-full"
        >
          {t("resetFilter")}
        </Button>
      </div>
    </form>
  );
}
