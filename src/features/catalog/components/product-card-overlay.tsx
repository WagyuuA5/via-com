"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Expand, Eye } from "lucide-react";
import type { CatalogMode, CatalogProduct } from "../types";
import type { RectLike } from "@/components/catalog/lightbox-math";

const ProductLightbox = dynamic(
  () =>
    import("@/components/catalog/product-lightbox").then(
      (m) => m.ProductLightbox
    ),
  { ssr: false }
);

const ProductQuickView = dynamic(
  () =>
    import("@/components/catalog/product-quick-view").then(
      (m) => m.ProductQuickView
    ),
  { ssr: false }
);

type ProductCardOverlayProps = {
  product: CatalogProduct;
  mode: CatalogMode;
};

let prefetched = false;
function prefetchOverlays() {
  if (prefetched) return;
  prefetched = true;
  void import("@/components/catalog/product-lightbox");
  void import("@/components/catalog/product-quick-view");
}

/**
 * Tombol aksi terpisah (sibling, BUKAN bersarang di dalam <a>) untuk:
 * - Membuka Lightbox foto (FLIP)
 * - Membuka dialog Lihat Cepat (Quick View)
 * Dimuat malas & di-prefetch saat hover/fokus.
 */
export function ProductCardOverlay({ product, mode }: ProductCardOverlayProps) {
  const t = useTranslations("catalog");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [originRect, setOriginRect] = useState<RectLike | null>(null);
  const zoomBtnRef = useRef<HTMLButtonElement | null>(null);
  const quickBtnRef = useRef<HTMLButtonElement | null>(null);

  // Prefetch saat idle agar klik pertama di HP (tanpa hover) tetap instan <= 100ms
  useEffect(() => {
    if (prefetched) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(() => prefetchOverlays(), { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => prefetchOverlays(), 400);
    return () => window.clearTimeout(timer);
  }, []);

  function openLightbox() {
    const cardMedia = zoomBtnRef.current?.closest("[data-card-media]");
    if (cardMedia) {
      const r = cardMedia.getBoundingClientRect();
      setOriginRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    }
    setLightboxOpen(true);
  }

  return (
    <>
      <div
        onMouseEnter={prefetchOverlays}
        onFocus={prefetchOverlays}
        className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex items-center justify-between gap-2 opacity-100 transition-opacity duration-200 sm:opacity-0 sm:group-hover/card:opacity-100 sm:group-focus-within/card:opacity-100"
      >
        <button
          ref={quickBtnRef}
          type="button"
          onClick={() => setQuickViewOpen(true)}
          aria-label={`${t("quickView")}: ${product.name}`}
          className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-background/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm ring-1 ring-border backdrop-blur-xs transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("quickView")}</span>
        </button>

        <button
          ref={zoomBtnRef}
          type="button"
          onClick={openLightbox}
          aria-label={`${t("zoomPhoto")}: ${product.name}`}
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl bg-background/95 text-foreground shadow-sm ring-1 ring-border backdrop-blur-xs transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Expand className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {lightboxOpen ? (
        <ProductLightbox
          images={product.images}
          alt={product.name}
          originRect={originRect}
          triggerEl={zoomBtnRef.current}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}

      {quickViewOpen ? (
        <ProductQuickView
          product={product}
          mode={mode}
          triggerEl={quickBtnRef.current}
          onClose={() => setQuickViewOpen(false)}
        />
      ) : null}
    </>
  );
}
