import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CatalogMode, CatalogProduct } from "../types";
import { PriceBlock } from "./price-block";
import { ProductCardOverlay } from "./product-card-overlay";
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

  const specChips = [
    product.specs.cpu,
    product.specs.ram,
    product.specs.storage,
  ].filter(Boolean) as string[];

  return (
    <Card className="group/card vcom-card-interactive vcom-elev-1 flex flex-col transition-colors duration-150 hover:border-primary/40 hover:shadow-md">
      <CardHeader className="space-y-3 pb-3">
        {/* Media 4:3 — Link utama + sibling overlay buttons (tanpa elemen interaktif bersarang) */}
        <div
          data-card-media
          className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-subtle"
        >
          <Link
            href={detailHref}
            aria-label={product.name}
            className="block h-full w-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Image
              src={imageSrc}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="vcom-card-img object-cover transition-transform duration-300 group-hover/card:scale-[1.04]"
            />
          </Link>

          <Badge
            variant="secondary"
            className="pointer-events-none absolute left-2.5 top-2.5 bg-background/90 text-[11px] font-semibold text-primary backdrop-blur-xs"
          >
            {mode === "rent" ? t("modeRentBadge") : t("modeBuyBadge")}
          </Badge>

          <ProductCardOverlay product={product} mode={mode} />
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-muted-foreground uppercase">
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
        {specChips.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {specChips.map((chip) => (
              <span
                key={chip}
                className="max-w-full truncate rounded-lg border border-border/80 bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {chip}
              </span>
            ))}
          </div>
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
