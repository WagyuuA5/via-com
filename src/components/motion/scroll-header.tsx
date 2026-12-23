"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ScrollHeaderProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Header yang menyusut & memberi latar buram halus saat halaman digulir,
 * menggunakan sentinel IntersectionObserver (tanpa scroll listener yang membaca layout).
 */
export function ScrollHeader({ children, className }: ScrollHeaderProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setScrolled(!entry.isIntersecting);
        }
      },
      { threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none h-px w-full"
      />
      <header
        data-scrolled={scrolled ? "true" : "false"}
        className={cn(
          "sticky top-0 z-40 w-full border-b transition-[background-color,border-color,box-shadow] duration-200",
          scrolled
            ? "border-border bg-background/85 shadow-sm backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-background"
            : "border-border/70 bg-background",
          className
        )}
      >
        {children}
      </header>
    </>
  );
}
