"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

type ImageGalleryProps = {
  images: string[];
  alt: string;
};

const FALLBACK_IMAGE = "/images/laptop-placeholder.svg";

export function ImageGallery({ images, alt }: ImageGalleryProps) {
  const safeImages = images.length > 0 ? images : [FALLBACK_IMAGE];
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <div className="space-y-3">
      {/* Main viewer: mendukung swipe horizontal di HP bila > 1 gambar */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-surface-subtle">
        <Image
          src={safeImages[activeIndex] ?? FALLBACK_IMAGE}
          alt={alt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover"
        />
      </div>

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
                "relative h-16 w-24 shrink-0 snap-start overflow-hidden rounded-xl border bg-surface-subtle transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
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
    </div>
  );
}
