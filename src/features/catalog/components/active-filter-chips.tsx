import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import type { CatalogFilterOptions, CatalogFilterParams } from "../types";
import { buildCatalogUrl, formatRupiah } from "../utils";

type ActiveFilterChipsProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
  options: CatalogFilterOptions;
};

export function ActiveFilterChips({
  basePath,
  filters,
  options,
}: ActiveFilterChipsProps) {
  const t = useTranslations("catalog");

  const chips: Array<{ key: string; label: string; href: string }> = [];

  if (filters.q) {
    chips.push({
      key: "q",
      label: `"${filters.q}"`,
      href: buildCatalogUrl(basePath, { ...filters, q: "", halaman: 1 }),
    });
  }

  if (filters.kategori) {
    const catName =
      options.categories.find((c) => c.slug === filters.kategori)?.name ??
      filters.kategori;
    chips.push({
      key: "kategori",
      label: `${t("categoryLabel")}: ${catName}`,
      href: buildCatalogUrl(basePath, { ...filters, kategori: "", halaman: 1 }),
    });
  }

  if (filters.brand) {
    chips.push({
      key: "brand",
      label: `${t("brandLabel")}: ${filters.brand}`,
      href: buildCatalogUrl(basePath, { ...filters, brand: "", halaman: 1 }),
    });
  }

  if (filters.tipe) {
    chips.push({
      key: "tipe",
      label: `Tipe: ${filters.tipe}`,
      href: buildCatalogUrl(basePath, { ...filters, tipe: "", halaman: 1 }),
    });
  }

  if (filters.cpu) {
    chips.push({
      key: "cpu",
      label: `${t("specLabels.cpu")}: ${filters.cpu}`,
      href: buildCatalogUrl(basePath, { ...filters, cpu: "", halaman: 1 }),
    });
  }

  if (filters.ram) {
    chips.push({
      key: "ram",
      label: `${t("specLabels.ram")}: ${filters.ram}`,
      href: buildCatalogUrl(basePath, { ...filters, ram: "", halaman: 1 }),
    });
  }

  if (filters.storage) {
    chips.push({
      key: "storage",
      label: `${t("specLabels.storage")}: ${filters.storage}`,
      href: buildCatalogUrl(basePath, { ...filters, storage: "", halaman: 1 }),
    });
  }

  if (filters.display) {
    chips.push({
      key: "display",
      label: `${t("specLabels.display")}: ${filters.display}`,
      href: buildCatalogUrl(basePath, { ...filters, display: "", halaman: 1 }),
    });
  }

  if (filters.hargaMin !== undefined) {
    chips.push({
      key: "hargaMin",
      label: `Min ${formatRupiah(filters.hargaMin)}`,
      href: buildCatalogUrl(basePath, {
        ...filters,
        hargaMin: undefined,
        halaman: 1,
      }),
    });
  }

  if (filters.hargaMaks !== undefined) {
    chips.push({
      key: "hargaMaks",
      label: `Maks ${formatRupiah(filters.hargaMaks)}`,
      href: buildCatalogUrl(basePath, {
        ...filters,
        hargaMaks: undefined,
        halaman: 1,
      }),
    });
  }

  if (filters.stok === "tersedia") {
    chips.push({
      key: "stok",
      label: t("stockAvailableOnly"),
      href: buildCatalogUrl(basePath, {
        ...filters,
        stok: "semua",
        halaman: 1,
      }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/30 bg-surface-subtle px-3 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span>{chip.label}</span>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ))}
      <Link
        href={basePath}
        className="inline-flex min-h-[36px] items-center px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        {t("resetFilter")}
      </Link>
    </div>
  );
}
