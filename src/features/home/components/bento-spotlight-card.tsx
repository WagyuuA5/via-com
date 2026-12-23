"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type BentoSpotlightCardProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Efek sorotan radial-gradient saat hover (hanya perangkat hover, di-throttle rAF).
 * Tidak memicu re-render React dan hanya memutasi CSS custom properties.
 */
export function BentoSpotlightCard({
  children,
  className,
}: BentoSpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el || rafRef.current !== null) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--spot-x", `${Math.round(clientX - rect.left)}px`);
      el.style.setProperty("--spot-y", `${Math.round(clientY - rect.top)}px`);
    });
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={cn("vcom-bento-card rounded-2xl", className)}
    >
      {children}
    </div>
  );
}
