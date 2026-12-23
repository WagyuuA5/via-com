"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Expand } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RectLike } from "@/components/catalog/lightbox-math";

const ProductLightbox = dynamic(
  () =>
    import("@/components/catalog/product-lightbox").then(
      (m) => m.ProductLightbox
    ),
  { ssr: false }
);

type ImageGalleryProps = {
  images: string[];
  alt: string;
};

const FALLBACK_IMAGE = "/images/laptop-placeholder.svg";

export function ImageGallery({ images, alt }: ImageGalleryProps) {
  const t = useTranslations("catalog");
  const safeImages = images.length > 0 ? images : [FALLBACK_IMAGE];
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [originRect, setOriginRect] = useState<RectLike | null>(null);
  const mainBtnRef = useRef<HTMLButtonElement | null>(null);

  function openLightbox() {
    if (mainBtnRef.current) {
      const r = mainBtnRef.current.getBoundingClientRect();
      setOriginRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    }
    setLightboxOpen(true);
  }

  return (
    <div className="space-y-3">
      {/* Main viewer 4:3 — klik untuk membuka Lightbox FLIP */}
      <button
        ref={mainBtnRef}
        type="button"
        onClick={openLightbox}
        onMouseEnter={() => {
          void import("@/components/catalog/product-lightbox");
        }}
        aria-label={`${t("zoomPhoto")}: ${alt}`}
        className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border bg-surface-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Image
          src={safeImages[activeIndex] ?? FALLBACK_IMAGE}
          alt={alt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl bg-background/90 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-xs ring-1 ring-border backdrop-blur-xs">
          <Expand className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>{t("zoomPhoto")}</span>
        </span>
      </button>

      {safeImages.length > 1 ? (
        <div
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1"
          role="list"
          aria-label="Galeri gambar produk"
        >
          {safeImages.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`${alt} (${idx + 1})`}
              aria-pressed={activeIndex === idx}
              className={cn(
                "relative h-16 w-24 shrink-0 snap-start cursor-pointer overflow-hidden rounded-xl border bg-surface-subtle transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                activeIndex === idx
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border opacity-75 hover:opacity-100"
              )}
            >
              <Image
                src={src}
                alt={`${alt} thumbnail ${idx + 1}`}
                fill
                sizes="96px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {lightboxOpen ? (
        <ProductLightbox
          images={safeImages}
          alt={alt}
          initialIndex={activeIndex}
          originRect={originRect}
          triggerEl={mainBtnRef.current}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </div>
  );
}
