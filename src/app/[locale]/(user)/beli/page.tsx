import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/constants";
import { CatalogBrowser } from "@/features/catalog/components/catalog-browser";
import { ProductGridSkeleton } from "@/features/catalog/components/product-grid-skeleton";
import {
  getCatalogFilterOptions,
  getCatalogProducts,
} from "@/features/catalog/queries";
import { parseCatalogSearchParams } from "@/features/catalog/schemas";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog");
  return {
    title: t("buyTitle"),
    description: t("buySubtitle"),
    alternates: {
      canonical: "/beli",
      languages: {
        id: "/beli",
        en: "/en/beli",
        "x-default": "/beli",
      },
    },
  };
}

async function BuyCatalogContent({ searchParams }: PageProps) {
  const [rawParams, locale] = await Promise.all([
    searchParams,
    getLocale() as Promise<AppLocale>,
  ]);
  const filters = parseCatalogSearchParams(rawParams);

  const [options, result] = await Promise.all([
    getCatalogFilterOptions("buy", locale),
    getCatalogProducts("buy", filters, locale),
  ]);

  return (
    <CatalogBrowser
      mode="buy"
      filters={filters}
      options={options}
      result={result}
    />
  );
}

export default function BeliCatalogPage({ searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="vcom-container py-10 md:py-14">
          <ProductGridSkeleton count={6} />
        </div>
      }
    >
      <BuyCatalogContent searchParams={searchParams} />
    </Suspense>
  );
}
