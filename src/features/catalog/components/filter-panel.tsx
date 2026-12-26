"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Search } from "lucide-react";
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

function parseMulti(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

type MultiOption = { value: string; label: string; count?: number };

function SearchableMultiGroup({
  id,
  label,
  placeholder,
  options,
  selected,
  onToggle,
  collapsible = false,
  defaultOpen = true,
  selectedUnitLabel,
}: {
  id: string;
  label: string;
  placeholder: string;
  options: MultiOption[];
  selected: string[];
  onToggle: (value: string) => void;
  collapsible?: boolean;
  defaultOpen?: boolean;
  selectedUnitLabel: string;
}) {
  const [query, setQuery] = useState("");
  const visible = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  const body = (
    <div className="space-y-2 pt-1">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={id}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="h-9 pl-8 text-xs"
        />
      </div>
      <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border bg-white p-2">
        {visible.length === 0 ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">—</p>
        ) : (
          visible.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <label
                key={opt.value}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#F5F8FD]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(opt.value)}
                    className="h-3.5 w-3.5 rounded border-border accent-[#0A3D91]"
                  />
                  <span className="truncate font-medium text-[#0B1220]">
                    {opt.label}
                  </span>
                </span>
                {typeof opt.count === "number" ? (
                  <span className="shrink-0 rounded-full bg-[#F5F8FD] px-1.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                    {opt.count}
                  </span>
                ) : null}
              </label>
            );
          })
        )}
      </div>
    </div>
  );

  if (collapsible) {
    return (
      <details open={defaultOpen || selected.length > 0} className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-medium text-foreground">
          <span>
            {label}
            {selected.length > 0 ? (
              <span className="ml-1.5 text-xs font-semibold text-[#0A3D91]">
                ({selected.length})
              </span>
            ) : null}
          </span>
          <ChevronDown
            className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        {body}
      </details>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {selected.length > 0 ? (
          <span className="text-xs font-semibold text-[#0A3D91]">
            {selected.length} {selectedUnitLabel}
          </span>
        ) : null}
      </div>
      {body}
    </div>
  );
}

/**
 * Panel Filter Katalog (Bagian 8.4):
 * - Kategori, Merek, Tipe, dan Atribut (Prosesor, RAM, Penyimpanan, Layar) tanpa batas jumlah
 * - Semua bisa dicari, multi-pilih (checkbox), dengan jumlah produk per pilihan
 * - Daftar panjang bisa digulir; di HP tampil dalam panel bawah (FilterSheet)
 */
export function FilterPanel({
  basePath,
  filters,
  options,
  onApplied,
}: FilterPanelProps) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  const isEn = locale === "en";
  const router = useRouter();

  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    parseMulti(filters.kategori)
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>(() =>
    parseMulti(filters.brand)
  );
  const [selectedTypes, setSelectedTypes] = useState<string[]>(() =>
    parseMulti(filters.tipe)
  );
  const [selectedCpu, setSelectedCpu] = useState<string[]>(() =>
    parseMulti(filters.cpu)
  );
  const [selectedRam, setSelectedRam] = useState<string[]>(() =>
    parseMulti(filters.ram)
  );
  const [selectedStorage, setSelectedStorage] = useState<string[]>(() =>
    parseMulti(filters.storage)
  );
  const [selectedDisplay, setSelectedDisplay] = useState<string[]>(() =>
    parseMulti(filters.display)
  );
  const [hargaMin, setHargaMin] = useState(
    filters.hargaMin !== undefined ? String(filters.hargaMin) : ""
  );
  const [hargaMaks, setHargaMaks] = useState(
    filters.hargaMaks !== undefined ? String(filters.hargaMaks) : ""
  );
  const [stok, setStok] = useState<StockFilterOption>(filters.stok);

  const toggleItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const minNum = hargaMin.trim() ? Number(hargaMin) : undefined;
    const maxNum = hargaMaks.trim() ? Number(hargaMaks) : undefined;

    router.push(
      buildCatalogUrl(basePath, {
        ...filters,
        kategori: selectedCategories.join(","),
        brand: selectedBrands.join(","),
        tipe: selectedTypes.join(","),
        cpu: selectedCpu.join(","),
        ram: selectedRam.join(","),
        storage: selectedStorage.join(","),
        display: selectedDisplay.join(","),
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
    setSelectedTypes([]);
    setSelectedCpu([]);
    setSelectedRam([]);
    setSelectedStorage([]);
    setSelectedDisplay([]);
    setHargaMin("");
    setHargaMaks("");
    setStok("semua");
    router.push(basePath);
    onApplied?.();
  };

  const selectedUnitLabel = isEn ? "selected" : "dipilih";
  const types = options.types ?? [];
  const attrs = options.attributes;

  return (
    <form onSubmit={handleApply} className="space-y-4">
      <SearchableMultiGroup
        id="filter-cat-search"
        label={t("categoryLabel")}
        placeholder={t("allCategories")}
        options={options.categories.map((c) => ({
          value: c.slug,
          label: c.name,
          count: c.count,
        }))}
        selected={selectedCategories}
        onToggle={(v) => setSelectedCategories((prev) => toggleItem(prev, v))}
        selectedUnitLabel={selectedUnitLabel}
      />

      <SearchableMultiGroup
        id="filter-brand-search"
        label={t("brandLabel")}
        placeholder={t("allBrands")}
        options={options.brands.map((b) => ({
          value: b,
          label: b,
          count: options.brandCounts?.[b],
        }))}
        selected={selectedBrands}
        onToggle={(v) => setSelectedBrands((prev) => toggleItem(prev, v))}
        selectedUnitLabel={selectedUnitLabel}
      />

      {types.length > 0 ? (
        <SearchableMultiGroup
          id="filter-type-search"
          label={isEn ? "Device Type" : "Tipe Perangkat"}
          placeholder={isEn ? "Search type..." : "Cari tipe..."}
          options={types.map((tOpt) => ({
            value: tOpt.value,
            label: tOpt.value,
            count: tOpt.count,
          }))}
          selected={selectedTypes}
          onToggle={(v) => setSelectedTypes((prev) => toggleItem(prev, v))}
          collapsible
          defaultOpen
          selectedUnitLabel={selectedUnitLabel}
        />
      ) : null}

      {attrs &&
      (attrs.cpu.length > 0 ||
        attrs.ram.length > 0 ||
        attrs.storage.length > 0 ||
        attrs.display.length > 0) ? (
        <>
          <Separator />
          <div className="space-y-2.5">
            {attrs.cpu.length > 0 ? (
              <SearchableMultiGroup
                id="filter-cpu-search"
                label={t("specLabels.cpu")}
                placeholder={isEn ? "Search processor..." : "Cari prosesor..."}
                options={attrs.cpu.map((o) => ({
                  value: o.value,
                  label: o.value,
                  count: o.count,
                }))}
                selected={selectedCpu}
                onToggle={(v) => setSelectedCpu((prev) => toggleItem(prev, v))}
                collapsible
                defaultOpen={false}
                selectedUnitLabel={selectedUnitLabel}
              />
            ) : null}

            {attrs.ram.length > 0 ? (
              <SearchableMultiGroup
                id="filter-ram-search"
                label={t("specLabels.ram")}
                placeholder={isEn ? "Search RAM..." : "Cari RAM..."}
                options={attrs.ram.map((o) => ({
                  value: o.value,
                  label: o.value,
                  count: o.count,
                }))}
                selected={selectedRam}
                onToggle={(v) => setSelectedRam((prev) => toggleItem(prev, v))}
                collapsible
                defaultOpen={false}
                selectedUnitLabel={selectedUnitLabel}
              />
            ) : null}

            {attrs.storage.length > 0 ? (
              <SearchableMultiGroup
                id="filter-storage-search"
                label={t("specLabels.storage")}
                placeholder={isEn ? "Search storage..." : "Cari penyimpanan..."}
                options={attrs.storage.map((o) => ({
                  value: o.value,
                  label: o.value,
                  count: o.count,
                }))}
                selected={selectedStorage}
                onToggle={(v) =>
                  setSelectedStorage((prev) => toggleItem(prev, v))
                }
                collapsible
                defaultOpen={false}
                selectedUnitLabel={selectedUnitLabel}
              />
            ) : null}

            {attrs.display.length > 0 ? (
              <SearchableMultiGroup
                id="filter-display-search"
                label={t("specLabels.display")}
                placeholder={isEn ? "Search display..." : "Cari layar..."}
                options={attrs.display.map((o) => ({
                  value: o.value,
                  label: o.value,
                  count: o.count,
                }))}
                selected={selectedDisplay}
                onToggle={(v) =>
                  setSelectedDisplay((prev) => toggleItem(prev, v))
                }
                collapsible
                defaultOpen={false}
                selectedUnitLabel={selectedUnitLabel}
              />
            ) : null}
          </div>
        </>
      ) : null}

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
