"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { CatalogFilterOptions, CatalogFilterParams } from "../types";
import { FilterPanel } from "./filter-panel";

type FilterSheetProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
  options: CatalogFilterOptions;
  activeCount: number;
};

export function FilterSheet({
  basePath,
  filters,
  options,
  activeCount,
}: FilterSheetProps) {
  const t = useTranslations("catalog");
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="md" className="lg:hidden">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>
            {t("filterButton")}
            {activeCount > 0 ? ` (${activeCount})` : ""}
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{t("filterTitle")}</SheetTitle>
        </SheetHeader>
        <div className="pt-2">
          <FilterPanel
            basePath={basePath}
            filters={filters}
            options={options}
            onApplied={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
