import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CatalogMode, CatalogProduct } from "../types";
import { summarizeSpecs } from "../utils";
import { PriceBlock } from "./price-block";
import { StockBadge } from "./stock-badge";

type ProductCardProps = {
  product: CatalogProduct;
  mode: CatalogMode;
};

export function ProductCard({ product, mode }: ProductCardProps) {
  const t = useTranslations("catalog");
  const basePath = mode === "rent" ? "/sewa" : "/beli";
  const detailHref = `${basePath}/${product.slug}`;
  const imageSrc = product.images[0] || "/images/laptop-placeholder.svg";
  const specSummary = summarizeSpecs(product.specs);

  return (
    <Card className="vcom-card-interactive flex flex-col transition-colors duration-150 hover:border-primary/40 hover:shadow-md">
      <CardHeader className="space-y-3 pb-3">
        <Link
          href={detailHref}
          className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Image
            src={imageSrc}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="vcom-card-img object-cover"
          />
        </Link>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase">
            {product.brand}
          </span>
          <StockBadge status={product.stockStatus} />
        </div>

        <CardTitle className="line-clamp-2 text-base sm:text-lg">
          <Link
            href={detailHref}
            className="transition-colors hover:text-primary focus-visible:underline focus-visible:outline-none"
          >
            {product.name}
          </Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {specSummary ? (
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {specSummary}
          </p>
        ) : null}

        <PriceBlock
          mode={mode}
          salePrice={product.salePrice}
          rental={product.rental}
        />
      </CardContent>

      <CardFooter className="pt-2">
        <Button variant="secondary" size="sm" asChild className="w-full">
          <Link href={detailHref}>{t("viewDetail")}</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
