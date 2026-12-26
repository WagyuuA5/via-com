import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogFilterParams } from "../types";
import { buildCatalogUrl } from "../utils";

type PaginationProps = {
  basePath: "/sewa" | "/beli";
  filters: CatalogFilterParams;
  page: number;
  totalPages: number;
};

export function Pagination({
  basePath,
  filters,
  page,
  totalPages,
}: PaginationProps) {
  const t = useTranslations("catalog");

  if (totalPages <= 1) return null;

  const prevHref = buildCatalogUrl(basePath, {
    ...filters,
    halaman: Math.max(1, page - 1),
  });
  const nextHref = buildCatalogUrl(basePath, {
    ...filters,
    halaman: Math.min(totalPages, page + 1),
  });

  return (
    <nav
      aria-label="Paginasi katalog"
      className="mt-8 flex items-center justify-between gap-4 border-t border-border pt-6"
    >
      {page > 1 ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={prevHref}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("prevPage")}</span>
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("prevPage")}</span>
        </Button>
      )}

      <span className="text-xs font-medium text-muted-foreground sm:text-sm">
        {t("pageOf", { page, total: totalPages })}
      </span>

      {page < totalPages ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={nextHref}>
            <span>{t("nextPage")}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          <span>{t("nextPage")}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </nav>
  );
}
