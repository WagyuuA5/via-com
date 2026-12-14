"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Indeks stagger 0..5 (maks 6 item, 60 ms per langkah). */
  index?: number;
  /** Elemen HTML pembungkus. */
  as?: "div" | "section" | "article" | "li";
};

/**
 * Progressive-enhancement scroll reveal:
 * - Tanpa JS atau di atas lipatan (above the fold): elemen langsung terlihat.
 * - Dengan JS pada elemen di bawah lipatan: diberi data-reveal="hidden" sampai
 *   berpotongan dengan viewport, lalu diubah ke data-reveal="visible" (sekali saja).
 */
export function Reveal({
  children,
  className,
  index = 0,
  as: Tag = "div",
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mode = document.documentElement.dataset.motion;
    if (
      mode === "off" ||
      mode === "reduced" ||
      mode === "lite" ||
      typeof IntersectionObserver === "undefined"
    ) {
      el.dataset.reveal = "visible";
      return;
    }

    // Jika elemen sudah berada di viewport / di atas lipatan, JANGAN sembunyikan!
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      el.dataset.reveal = "visible";
      return;
    }

    el.dataset.reveal = "hidden";

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.reveal = "visible";
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const clamped = Math.max(0, Math.min(5, index));
  const style = { "--i": clamped } as CSSProperties;

  return (
    <Tag
      ref={ref as never}
      data-reveal=""
      style={style}
      className={cn(className)}
    >
      {children}
    </Tag>
  );
}

type RevealGroupProps = {
  children: ReactNode;
  className?: string;
};

/** Pembungkus semantik untuk grup kartu/item yang menggunakan Reveal berindeks. */
export function RevealGroup({ children, className }: RevealGroupProps) {
  return <div className={cn(className)}>{children}</div>;
}
