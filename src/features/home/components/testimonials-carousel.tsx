"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ReviewCard } from "@/features/reviews/components/review-card";
import type { PublicReview } from "@/features/reviews/types";
import { Link } from "@/lib/i18n/navigation";

type TestimonialsCarouselProps = {
  items: PublicReview[];
  isEn: boolean;
};

/**
 * Carousel Testimoni Klien di Beranda sesuai docs/DESIGN_SPEC.md Bagian 5:
 * - Kartu: 3 desktop (>= 992px), 2 tablet (640-991px), 1 HP (< 640px), celah 20 px, min-height 300 px
 * - Titik carousel: 10 px (aktif 13 px #0A3D91, tidak aktif #C5D3EA), celah 12 px, 24 px di bawah kartu
 * - Tombol "Lihat Semua Ulasan →": 250×40 px pil gradien more, 28 px di bawah titik, menuju /ulasan
 * - Geser otomatis tiap 6 detik, berhenti saat hover/fokus, bisa digeser dengan jari & keyboard
 */
export function TestimonialsCarousel({
  items,
  isEn,
}: TestimonialsCarouselProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const total = items.length;
  const next = useCallback(() => {
    if (total <= 1) return;
    setIndex((prev) => (prev + 1) % total);
  }, [total]);

  const prev = useCallback(() => {
    if (total <= 1) return;
    setIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (paused || total <= 1) return;
    const mq =
      typeof window !== "undefined"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    if (mq?.matches) return;
    const timer = window.setInterval(next, 6000);
    return () => window.clearInterval(timer);
  }, [paused, total, next]);

  if (total === 0) return null;

  const visibleCount = Math.min(3, total);
  const visibleItems: PublicReview[] = [];
  for (let offset = 0; offset < visibleCount; offset += 1) {
    const picked = items[(index + offset) % total];
    if (picked) visibleItems.push(picked);
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={isEn ? "Client testimonials" : "Testimoni klien"}
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          next();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          prev();
        }
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        touchStartX.current = null;
        if (dx < -40) next();
        else if (dx > 40) prev();
      }}
      className="focus:outline-none"
    >
      {/* Grid 3 / 2 / 1 dengan celah 20 px */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item, cardIdx) => (
          <div
            key={`${item.id}-${cardIdx}`}
            className={
              cardIdx === 1
                ? "hidden sm:block"
                : cardIdx === 2
                  ? "hidden lg:block"
                  : "block"
            }
          >
            <ReviewCard review={item} isEn={isEn} />
          </div>
        ))}
      </div>

      {/* Titik carousel: 10 px (aktif 13 px #0A3D91, lainnya #C5D3EA), celah 12 px, 24 px di bawah kartu */}
      {total > 1 ? (
        <div
          className="mt-6 flex items-center justify-center gap-3"
          role="tablist"
          aria-label={isEn ? "Choose testimonial slide" : "Pilih slide testimoni"}
        >
          {items.map((it, dotIdx) => {
            const active = dotIdx === index;
            return (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${isEn ? "Slide" : "Slide"} ${dotIdx + 1}`}
                onClick={() => setIndex(dotIdx)}
                className={
                  active
                    ? "h-[13px] w-[13px] rounded-full bg-[#0A3D91] transition-all cursor-pointer"
                    : "h-[10px] w-[10px] rounded-full bg-[#C5D3EA] transition-all hover:bg-[#0A3D91]/60 cursor-pointer"
                }
              />
            );
          })}
        </div>
      ) : null}

      {/* Tombol "Lihat Semua Ulasan →": 250×40 px pil gradien more, 28 px di bawah titik */}
      <div className="mt-7 flex justify-center">
        <Link
          href="/ulasan"
          className="inline-flex h-10 w-[250px] items-center justify-center gap-2 whitespace-nowrap rounded-full vcom-more-gradient text-[15px] font-semibold text-white shadow-[0_6px_16px_rgba(10,61,145,0.22)] transition-transform hover:-translate-y-0.5"
        >
          <span>{isEn ? "View All Reviews" : "Lihat Semua Ulasan"}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
