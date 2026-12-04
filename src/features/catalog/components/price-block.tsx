import { useTranslations } from "next-intl";
import type { CatalogMode, CatalogRentalInfo } from "../types";
import { formatRupiah } from "../utils";

type PriceBlockProps = {
  mode: CatalogMode;
  salePrice: number | null;
  rental: CatalogRentalInfo | null;
  variant?: "card" | "detail";
};

export function PriceBlock({
  mode,
  salePrice,
  rental,
  variant = "card",
}: PriceBlockProps) {
  const t = useTranslations("catalog");

  if (mode === "rent" && rental) {
    return (
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{t("rentFrom")}</p>
        <p
          className={
            variant === "detail"
              ? "text-2xl font-bold text-primary sm:text-3xl"
              : "text-lg font-bold text-primary"
          }
        >
          {formatRupiah(rental.pricePerMonth)}
          <span className="text-xs font-medium text-muted-foreground">
            {t("perMonth")}
          </span>
        </p>
        {variant === "detail" ? (
          <p className="text-xs text-muted-foreground">
            {formatRupiah(rental.pricePerDay)}
            {t("perDay")} · {t("minQty", { qty: rental.minQty })} ·{" "}
            {t("minDuration", { days: rental.minDurationDays })}
          </p>
        ) : null}
      </div>
    );
  }

  if (mode === "buy" && salePrice !== null) {
    return (
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{t("buyPrice")}</p>
        <p
          className={
            variant === "detail"
              ? "text-2xl font-bold text-foreground sm:text-3xl"
              : "text-lg font-bold text-foreground"
          }
        >
          {formatRupiah(salePrice)}
        </p>
      </div>
    );
  }

  return null;
}
