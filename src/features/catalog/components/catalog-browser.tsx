import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicSiteSettings } from "@/lib/public-settings";
import type {
  CatalogFilterOptions,
  CatalogFilterParams,
  CatalogListResult,
  CatalogMode,
} from "../types";
import { ActiveFilterChips } from "./active-filter-chips";
import { FilterPanel } from "./filter-panel";
import { FilterSheet } from "./filter-sheet";
import { Pagination } from "./pagination";
import { ProductGrid } from "./product-grid";
import { SearchBox } from "./search-box";
import { SortSelect } from "./sort-select";

type CatalogBrowserProps = {
  mode: CatalogMode;
  filters: CatalogFilterParams;
  options: CatalogFilterOptions;
  result: CatalogListResult;
};

export async function CatalogBrowser({
  mode,
  filters,
  options,
  result,
}: CatalogBrowserProps) {
  const [t, settings] = await Promise.all([
    getTranslations("catalog"),
    getPublicSiteSettings(),
  ]);
  const basePath = mode === "rent" ? "/sewa" : "/beli";

  const activeFilterCount = [
    filters.kategori,
    filters.brand,
    filters.tipe,
    filters.cpu,
    filters.ram,
    filters.storage,
    filters.display,
    filters.hargaMin !== undefined ? "1" : "",
    filters.hargaMaks !== undefined ? "1" : "",
    filters.stok === "tersedia" ? "1" : "",
  ].filter(Boolean).length;

  return (
    <div className="vcom-container py-10 md:py-14">
      <header className="mb-8 space-y-2">
        <h1 className="vcom-h1 font-bold text-foreground">
          {mode === "rent" ? t("rentTitle") : t("buyTitle")}
        </h1>
        <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
          {mode === "rent" ? t("rentSubtitle") : t("buySubtitle")}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar Filter */}
        <aside
          aria-label={t("filterTitle")}
          className="hidden lg:col-span-3 lg:block"
        >
          <Card className="sticky top-24">
            <CardHeader className="pb-4">
              <CardTitle className="text-base">{t("filterTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FilterPanel
                basePath={basePath}
                filters={filters}
                options={options}
              />
            </CardContent>
          </Card>
        </aside>

        {/* Main Content */}
        <div className="space-y-5 lg:col-span-9">
          <div className="sticky top-[68px] z-20 -mx-1 rounded-2xl border border-border/70 bg-background/95 p-2.5 shadow-xs backdrop-blur-sm sm:mx-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchBox basePath={basePath} filters={filters} />
              <div className="flex items-center gap-2">
                <FilterSheet
                  basePath={basePath}
                  filters={filters}
                  options={options}
                  activeCount={activeFilterCount}
                />
                <SortSelect basePath={basePath} filters={filters} />
              </div>
            </div>
          </div>

          <ActiveFilterChips
            basePath={basePath}
            filters={filters}
            options={options}
          />

          <p
            role="status"
            aria-live="polite"
            className="text-xs font-medium text-muted-foreground sm:text-sm"
          >
            {t("resultsCount", {
              count: result.items.length,
              total: result.totalCount,
            })}
          </p>

          <ProductGrid
            items={result.items}
            mode={mode}
            whatsappNumber={settings.whatsappNumber}
          />

          <Pagination
            basePath={basePath}
            filters={filters}
            page={result.page}
            totalPages={result.totalPages}
          />
        </div>
      </div>
    </div>
  );
}
