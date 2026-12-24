"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Quote, Star } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type CarouselTestimonial = {
  id: string;
  quote: string;
  authorName: string;
  authorRole?: string | null;
  company?: string | null;
};

type TestimonialsCarouselProps = {
  items: CarouselTestimonial[];
  isEn: boolean;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "VC";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? "V"}${last[0] ?? "C"}`.toUpperCase();
}

/**
 * Carousel Testimoni Klien (Fase 15 D.6):
 * - 3 kartu desktop / 2 tablet / 1 HP
 * - Bintang, tanda kutip biru, inisial, nama, jabatan, perusahaan
 * - Navigasi titik, tombol panah, geser sentuh, tombol jeda, tombol ungu "Lihat Semua Testimoni"
 */
export function TestimonialsCarousel({ items, isEn }: TestimonialsCarouselProps) {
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

  // Tampilkan hingga 3 kartu berurutan mulai dari `index` (wrap-around)
  const visibleCount = Math.min(3, total);
  const visibleItems: CarouselTestimonial[] = [];
  for (let offset = 0; offset < visibleCount; offset += 1) {
    const picked = items[(index + offset) % total];
    if (picked) visibleItems.push(picked);
  }

  return (
    <div
      className="space-y-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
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
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item, cardIdx) => (
          <Card
            key={`${item.id}-${cardIdx}`}
            className={`vcom-elev-2 h-full border-purple-100 bg-white ${
              cardIdx === 1
                ? "hidden md:flex md:flex-col"
                : cardIdx === 2
                  ? "hidden lg:flex lg:flex-col"
                  : "flex flex-col"
            }`}
          >
            <CardContent className="flex flex-1 flex-col justify-between space-y-5 p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5 text-[#ffc107]" aria-label="5 / 5">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star
                        key={s}
                        className="h-4 w-4 fill-current"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <Quote
                    className="h-7 w-7 text-[#0d6efd]/25"
                    aria-hidden="true"
                  />
                </div>
                <blockquote className="text-sm leading-relaxed text-[#374151]">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>

              <div className="flex items-center gap-3 border-t border-border/80 pt-4">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-[#6610f2]"
                >
                  {getInitials(item.authorName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#111827]">
                    {item.authorName}
                  </p>
                  <p className="truncate text-xs text-[#6b7280]">
                    {[item.authorRole, item.company].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {total > 1 ? (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label={isEn ? "Previous testimonial" : "Testimoni sebelumnya"}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-colors hover:border-[#6610f2] hover:text-[#6610f2] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label={isEn ? "Next testimonial" : "Testimoni berikutnya"}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-colors hover:border-[#6610f2] hover:text-[#6610f2] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={
                  paused
                    ? isEn
                      ? "Play testimonials carousel"
                      : "Jalankan carousel testimoni"
                    : isEn
                      ? "Pause testimonials carousel"
                      : "Jeda carousel testimoni"
                }
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-muted-foreground transition-colors hover:text-[#6610f2] cursor-pointer"
              >
                {paused ? (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <div className="ml-2 flex items-center gap-1.5" role="tablist">
                {items.map((it, dotIdx) => (
                  <button
                    key={it.id}
                    type="button"
                    role="tab"
                    aria-selected={dotIdx === index}
                    aria-label={`${isEn ? "Slide" : "Slide"} ${dotIdx + 1}`}
                    onClick={() => setIndex(dotIdx)}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      dotIdx === index
                        ? "w-7 bg-[#6610f2]"
                        : "w-2.5 bg-purple-200 hover:bg-purple-300"
                    }`}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>

        <Button variant="purple" size="md" asChild>
          <Link href="/tentang#testimoni">
            {isEn ? "View All Testimonials" : "Lihat Semua Testimoni"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
