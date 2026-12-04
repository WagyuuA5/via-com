"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CatalogFilterParams, SortOption } from "../types";
import { buildCatalogUrl } from "../utils";

type SortSelectProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
};

export function SortSelect({ basePath, filters }: SortSelectProps) {
  const t = useTranslations("catalog");
  const router = useRouter();

  const handleValueChange = (val: string) => {
    router.push(
      buildCatalogUrl(basePath, {
        ...filters,
        urut: val as SortOption,
        halaman: 1,
      })
    );
  };

  return (
    <div className="w-full sm:w-48">
      <Select value={filters.urut} onValueChange={handleValueChange}>
        <SelectTrigger aria-label={t("sortLabel")}>
          <SelectValue placeholder={t("sortLabel")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="terbaru">{t("sortNewest")}</SelectItem>
          <SelectItem value="harga-terendah">{t("sortPriceAsc")}</SelectItem>
          <SelectItem value="harga-tertinggi">{t("sortPriceDesc")}</SelectItem>
          <SelectItem value="nama">{t("sortName")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
