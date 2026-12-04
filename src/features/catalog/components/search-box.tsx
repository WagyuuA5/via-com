"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { CatalogFilterParams } from "../types";
import { buildCatalogUrl } from "../utils";

type SearchBoxProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
};

export function SearchBox({ basePath, filters }: SearchBoxProps) {
  const t = useTranslations("catalog");
  const router = useRouter();
  const [value, setValue] = useState(filters.q);

  useEffect(() => {
    setValue(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed === filters.q) return;

    const timer = setTimeout(() => {
      router.push(
        buildCatalogUrl(basePath, {
          ...filters,
          q: trimmed,
          halaman: 1,
        })
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [value, basePath, filters, router]);

  return (
    <div className="relative flex-1">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchLabel")}
        className="pr-10 pl-10"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            setValue("");
            router.push(
              buildCatalogUrl(basePath, { ...filters, q: "", halaman: 1 })
            );
          }}
          aria-label={t("resetFilter")}
          className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
