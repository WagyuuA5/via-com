import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getFeaturedProducts } from "../queries";

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function summarizeSpecs(specs: Record<string, unknown>): string {
  const keys = ["cpu", "ram", "storage", "panel"];
  const parts = keys
    .map((key) => specs[key])
    .filter((val): val is string => typeof val === "string" && val.length > 0);
  return parts.slice(0, 3).join(" · ");
}

export function FeaturedProductsSkeleton() {
  return (
    <section className="py-12 md:py-20">
      <div className="vcom-container space-y-8">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-72" />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <CardHeader className="space-y-3">
                <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardFooter>
                <Skeleton className="h-11 w-full rounded-xl" />
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function FeaturedProductsSection() {
  const t = await getTranslations("home.featured");
  const products = await getFeaturedProducts(6);

  return (
    <section className="py-12 md:py-20">
      <div className="vcom-container space-y-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              {t("eyebrow")}
            </p>
            <h2 className="vcom-h2 font-bold text-foreground">{t("title")}</h2>
            <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/sewa">
                <span>{t("viewAllRent")}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/beli">{t("viewAllBuy")}</Link>
            </Button>
          </div>
        </div>

        {products.length === 0 ? (
          <Card>
            <CardContent className="space-y-2 py-12 text-center">
              <p className="text-base font-semibold text-foreground">
                {t("emptyTitle")}
              </p>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                {t("emptyDesc")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const imageSrc =
                product.images[0] || "/images/laptop-placeholder.svg";
              const specSummary = summarizeSpecs(product.specs);
              const detailHref = product.is_for_rent
                ? `/sewa/${product.slug}`
                : `/beli/${product.slug}`;

              return (
                <Card key={product.id} className="flex flex-col">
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
                        className="object-cover"
                      />
                    </Link>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">
                        {product.brand}
                      </span>
                      <Badge variant="success">{t("availableTag")}</Badge>
                    </div>
                    <CardTitle className="line-clamp-2 text-base sm:text-lg">
                      <Link
                        href={detailHref}
                        className="transition-colors hover:text-primary"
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

                    {product.is_for_rent && product.price_per_month ? (
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("rentFrom")}
                        </p>
                        <p className="text-lg font-bold text-primary">
                          {formatRupiah(product.price_per_month)}
                          <span className="text-xs font-medium text-muted-foreground">
                            {t("perMonth")}
                          </span>
                        </p>
                      </div>
                    ) : product.is_for_sale && product.sale_price ? (
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("buyPrice")}
                        </p>
                        <p className="text-lg font-bold text-foreground">
                          {formatRupiah(product.sale_price)}
                        </p>
                      </div>
                    ) : null}
                  </CardContent>

                  <CardFooter className="pt-2">
                    <Button variant="secondary" size="sm" asChild className="w-full">
                      <Link href={detailHref}>
                        {t("requestQuoteBtn")}
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
