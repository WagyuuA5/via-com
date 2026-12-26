"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ScrollHeaderProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Header lengket setinggi 76 px dengan efek kaca (rgba(255,255,255,.82) + blur 12 px)
 * setelah halaman digulir lebih dari 8 px, memakai sentinel IntersectionObserver.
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
      {/* Sentinel 8 px di puncak halaman agar kaca aktif tepat saat scroll > 8 px */}
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[8px] w-full"
      />
      <header
        data-scrolled={scrolled ? "true" : "false"}
        className={cn(
          "sticky top-0 z-40 h-[76px] w-full border-b border-[#E2E8F0] transition-[background-color,border-color,box-shadow] duration-200",
          scrolled
            ? "bg-white/82 backdrop-blur-[12px] shadow-[0_2px_12px_rgba(17,24,39,0.08)] supports-[not(backdrop-filter:blur(12px))]:bg-white"
            : "bg-white",
          className
        )}
      >
        {children}
      </header>
    </>
  );
}
