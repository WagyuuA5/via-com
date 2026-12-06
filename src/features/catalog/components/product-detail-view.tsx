import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { FileText, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import { env } from "@/lib/env";
import { getPublicSiteSettings } from "@/lib/public-settings";
import type { CatalogMode, CatalogProduct } from "../types";
import { Breadcrumbs } from "./breadcrumbs";
import { ImageGallery } from "./image-gallery";
import { PriceBlock } from "./price-block";
import { ProductCard } from "./product-card";
import { SpecList } from "./spec-list";
import { StockBadge } from "./stock-badge";

type ProductDetailViewProps = {
  mode: CatalogMode;
  product: CatalogProduct;
  similarProducts: CatalogProduct[];
};

export async function ProductDetailView({
  mode,
  product,
  similarProducts,
}: ProductDetailViewProps) {
  const [t, tNav, settings] = await Promise.all([
    getTranslations("catalog"),
    getTranslations("nav"),
    getPublicSiteSettings(),
  ]);

  const basePath = mode === "rent" ? "/sewa" : "/beli";
  const listLabel = mode === "rent" ? tNav("rent") : tNav("buy");
  const productUrl = `${env.appUrl}${basePath}/${product.slug}`;

  const cleanPhone = settings.whatsappNumber.replace(/\D/g, "");
  const waMessage = t("waProductPrefill", {
    name: product.name,
    url: productUrl,
  });
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMessage)}`
    : "/kontak";

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    description: product.description ?? undefined,
    offers:
      mode === "buy" && product.salePrice !== null
        ? {
            "@type": "Offer",
            priceCurrency: "IDR",
            price: product.salePrice,
            availability: "https://schema.org/InStock",
            url: productUrl,
          }
        : mode === "rent" && product.rental
          ? {
              "@type": "Offer",
              priceCurrency: "IDR",
              price: product.rental.pricePerMonth,
              availability:
                product.stockStatus === "out_of_stock"
                  ? "https://schema.org/OutOfStock"
                  : "https://schema.org/InStock",
              url: productUrl,
            }
          : undefined,
  };

  return (
    <div className="vcom-container py-8 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />

      <Breadcrumbs
        items={[
          { label: tNav("home"), href: "/" },
          { label: listLabel, href: basePath },
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <ImageGallery images={product.images} alt={product.name} />
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold tracking-wider text-primary uppercase">
                {product.brand}
              </span>
              {product.category ? (
                <Link
                  href={`${basePath}?kategori=${product.category.slug}`}
                  className="text-xs text-muted-foreground hover:text-primary"
                >
                  · {product.category.name}
                </Link>
              ) : null}
              <StockBadge status={product.stockStatus} />
            </div>

            <h1 className="vcom-h2 font-bold text-foreground">
              {product.name}
            </h1>

            {product.description ? (
              <p className="vcom-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
                {product.description}
              </p>
            ) : null}
          </div>

          <Separator />

          <PriceBlock
            mode={mode}
            salePrice={product.salePrice}
            rental={product.rental}
            variant="detail"
          />

          <div className="flex flex-col gap-3 sm:flex-row">
            {mode === "rent" ? (
              <Button variant="primary" size="lg" asChild className="flex-1">
                <Link href={`/penawaran?produk=${product.slug}`}>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>{t("requestQuoteUnit")}</span>
                </Link>
              </Button>
            ) : (
              <>
                <AddToCartButton
                  productId={product.id}
                  disabled={product.stockSale <= 0}
                />
                <Button variant="outline" size="lg" asChild className="flex-1">
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{t("askWhatsapp")}</span>
                  </a>
                </Button>
              </>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <h2 className="text-base font-semibold text-foreground">
              {t("specsTitle")}
            </h2>
            <SpecList specs={product.specs} />
          </div>
        </div>
      </div>

      {similarProducts.length > 0 ? (
        <section className="mt-14 space-y-6 border-t border-border pt-10">
          <h2 className="vcom-h3 font-bold text-foreground">
            {t("similarTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similarProducts.map((item) => (
              <ProductCard key={item.id} product={item} mode={mode} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
