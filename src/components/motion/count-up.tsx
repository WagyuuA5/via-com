"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type CountUpProps = {
  /** Teks nilai akhir yang dirender di SSR/no-JS (mis. "500+", "99%", "24 Jam"). */
  value: string;
  className?: string;
  durationMs?: number;
};

function parseMetricValue(raw: string): {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
} | null {
  const match = raw.match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) return null;
  const prefix = match[1] ?? "";
  const numPart = match[2] ?? "";
  const suffix = match[3] ?? "";
  if (!numPart) return null;
  const normalized = numPart.replace(",", ".");
  const target = Number(normalized);
  if (!Number.isFinite(target) || target <= 0) return null;
  const fracPart = normalized.split(".")[1];
  const decimals = fracPart ? fracPart.length : 0;
  return { prefix, target, decimals, suffix };
}

/**
 * Animasi hitung-naik untuk angka metrik kepercayaan:
 * - Teks akhir selalu ada di HTML SSR (terlihat penuh tanpa JS).
 * - Menggunakan tabular-nums agar lebar tidak bergeser (0 CLS).
 * - Memperbarui textContent langsung di rAF (0 React re-render per frame).
 * - Langsung tampil nilai akhir pada reduced-motion, lite, atau off.
 */
export function CountUp({
  value,
  className,
  durationMs = 600,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);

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
      el.textContent = value;
      return;
    }

    const parsed = parseMetricValue(value);
    if (!parsed) return;

    let rafId = 0;
    let started = false;

    const runAnimation = () => {
      if (started) return;
      started = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - (1 - progress) ** 3;
        const current = parsed.target * eased;
        const formatted =
          parsed.decimals > 0
            ? current.toFixed(parsed.decimals)
            : String(Math.round(current));
        el.textContent = `${parsed.prefix}${formatted}${parsed.suffix}`;

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          el.textContent = value;
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            runAnimation();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, durationMs]);

  return (
    <span ref={ref} className={cn("inline-block tabular-nums", className)}>
      {value}
    </span>
  );
}
