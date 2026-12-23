"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight, FileText, X } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";
import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import type { CatalogMode, CatalogProduct } from "@/features/catalog/types";
import { PriceBlock } from "@/features/catalog/components/price-block";
import { StockBadge } from "@/features/catalog/components/stock-badge";

type ProductQuickViewProps = {
  product: CatalogProduct;
  mode: CatalogMode;
  triggerEl?: HTMLElement | null;
  onClose: () => void;
};

export function ProductQuickView({
  product,
  mode,
  triggerEl = null,
  onClose,
}: ProductQuickViewProps) {
  const t = useTranslations("catalog");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const basePath = mode === "rent" ? "/sewa" : "/beli";
  const detailHref = `${basePath}/${product.slug}`;
  const imageSrc = product.images[0] || "/images/laptop-placeholder.svg";

  const specChips = [
    product.specs.cpu,
    product.specs.ram,
    product.specs.storage,
  ].filter(Boolean) as string[];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (triggerEl && typeof triggerEl.focus === "function") {
        triggerEl.focus();
      }
    };
  }, [onClose, triggerEl]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${t("quickView")}: ${product.name}`}
        tabIndex={-1}
        className="vcom-elev-3 vcom-fade-up relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-background p-5 sm:p-6 focus:outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeLightbox")}
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-surface-subtle">
              <Image
                src={imageSrc}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 100vw, 260px"
                className="object-cover"
              />
            </div>
          </div>

          <div className="space-y-4 sm:col-span-7 sm:pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-primary uppercase">
                {product.brand}
              </span>
              <StockBadge status={product.stockStatus} />
            </div>

            <h2 className="text-lg font-bold text-foreground sm:text-xl">
              {product.name}
            </h2>

            {specChips.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {specChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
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

            <div className="flex flex-col gap-2 pt-1">
              {mode === "rent" ? (
                <Button variant="primary" size="sm" asChild className="min-h-[44px]">
                  <Link href={`/penawaran?produk=${product.slug}`} onClick={onClose}>
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    <span>{t("requestQuoteUnit")}</span>
                  </Link>
                </Button>
              ) : (
                <AddToCartButton
                  productId={product.id}
                  disabled={product.stockSale <= 0}
                />
              )}

              <div className="flex flex-wrap gap-2">
                <WhatsAppContactButton
                  variant="outline"
                  size="sm"
                  context={{
                    type: "product",
                    productName: product.name,
                    productUrl: detailHref,
                    mode,
                  }}
                  label={t("askWhatsapp")}
                  className="min-h-[44px] flex-1"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  asChild
                  className="min-h-[44px] flex-1"
                >
                  <Link href={detailHref} onClick={onClose}>
                    <span>{t("viewDetail")}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
