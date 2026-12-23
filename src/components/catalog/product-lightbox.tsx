"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  clampPan,
  clampZoom,
  classifySwipeGesture,
  computeFlipDelta,
  wrapIndex,
  type RectLike,
} from "./lightbox-math";

export type ProductLightboxProps = {
  images: string[];
  alt: string;
  initialIndex?: number;
  originRect?: RectLike | null;
  triggerEl?: HTMLElement | null;
  onClose: () => void;
};

/**
 * Lightbox foto produk tanpa pustaka eksternal (target <= 8 kB gzip):
 * - Transisi elemen-bersama FLIP (transform + opacity, 300ms)
 * - Navigasi panah, keyboard, geser, strip thumbnail, preload foto berikutnya
 * - Zoom (ketuk 2x, roda, pinch) + pan ter-clamp; geser ke bawah untuk tutup
 * - Aksesibel: aria-modal, focus trap, inert latar, kembali ke pemicu, 44px target sentuh
 */
export function ProductLightbox({
  images,
  alt,
  initialIndex = 0,
  originRect = null,
  triggerEl = null,
  onClose,
}: ProductLightboxProps) {
  const t = useTranslations("catalog");
  const safeImages = useMemo(
    () => (images.length > 0 ? images : ["/images/laptop-placeholder.svg"]),
    [images]
  );
  const [index, setIndex] = useState(() =>
    wrapIndex(initialIndex, safeImages.length)
  );
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [entered, setEntered] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    active: boolean;
    pinchDist: number;
    pinchScale: number;
  }>({
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
    active: false,
    pinchDist: 0,
    pinchScale: 1,
  });

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const go = useCallback(
    (delta: number) => {
      setIndex((prev) => wrapIndex(prev + delta, safeImages.length));
      setScale(1);
      setPan({ x: 0, y: 0 });
    },
    [safeImages.length]
  );

  // Transisi masuk FLIP + kunci scroll (baca rect SEBELUM mutasi layout untuk hindari reflow)
  useEffect(() => {
    const motionAttr = document.documentElement.getAttribute("data-motion");
    const reduced =
      motionAttr === "reduced" ||
      motionAttr === "off" ||
      motionAttr === "lite" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const wrap = imgWrapRef.current;
    const targetRect = !reduced && originRect && wrap ? wrap.getBoundingClientRect() : null;

    const prevOverflow = document.body.style.overflow;
    const mainEl = document.getElementById("main-content");

    if (targetRect && originRect && wrap) {
      const delta = computeFlipDelta(originRect, targetRect);
      wrap.style.transition = "none";
      wrap.style.transform = `translate3d(${delta.dx}px, ${delta.dy}px, 0) scale(${delta.scaleX}, ${delta.scaleY})`;
      wrap.style.opacity = "0.6";
      requestAnimationFrame(() => {
        document.body.style.overflow = "hidden";
        if (mainEl) mainEl.setAttribute("inert", "");
        dialogRef.current?.focus({ preventScroll: true });
        requestAnimationFrame(() => {
          wrap.style.transition =
            "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out";
          wrap.style.transform = "translate3d(0, 0, 0) scale(1)";
          wrap.style.opacity = "1";
          setEntered(true);
        });
      });
    } else {
      document.body.style.overflow = "hidden";
      if (mainEl) mainEl.setAttribute("inert", "");
      dialogRef.current?.focus({ preventScroll: true });
      setEntered(true);
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (mainEl) mainEl.removeAttribute("inert");
      if (triggerEl && typeof triggerEl.focus === "function") {
        triggerEl.focus({ preventScroll: true });
      }
    };
  }, [originRect, triggerEl]);

  // Preload foto berikutnya
  useEffect(() => {
    if (safeImages.length <= 1) return;
    const nextUrl = safeImages[wrapIndex(index + 1, safeImages.length)];
    if (!nextUrl) return;
    const img = new window.Image();
    img.src = nextUrl;
  }, [index, safeImages]);

  // Keyboard navigation + focus trap
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" && safeImages.length > 1) {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" && safeImages.length > 1) {
        e.preventDefault();
        go(-1);
      } else if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, onClose, safeImages.length]);

  const applyZoom = useCallback((nextScale: number) => {
    const clamped = clampZoom(nextScale);
    setScale(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    } else if (stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      setPan((prev) => clampPan(prev.x, prev.y, clamped, rect.width, rect.height));
    }
  }, []);

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    applyZoom(scale + (e.deltaY < 0 ? 0.35 : -0.35));
  }

  function handleDoubleClick() {
    applyZoom(scale > 1.05 ? 1 : 2.2);
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
      const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
      dragRef.current.pinchDist = Math.hypot(dx, dy);
      dragRef.current.pinchScale = scale;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    dragRef.current.active = true;
    dragRef.current.startX = touch.clientX;
    dragRef.current.startY = touch.clientY;
    dragRef.current.panX = pan.x;
    dragRef.current.panY = pan.y;
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && dragRef.current.pinchDist > 0) {
      const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
      const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
      const dist = Math.hypot(dx, dy);
      applyZoom(dragRef.current.pinchScale * (dist / dragRef.current.pinchDist));
      return;
    }
    if (!dragRef.current.active || scale <= 1 || !stageRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const rect = stageRef.current.getBoundingClientRect();
    setPan(
      clampPan(
        dragRef.current.panX + (touch.clientX - dragRef.current.startX),
        dragRef.current.panY + (touch.clientY - dragRef.current.startY),
        scale,
        rect.width,
        rect.height
      )
    );
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - dragRef.current.startX;
    const dy = touch.clientY - dragRef.current.startY;
    const gesture = classifySwipeGesture(dx, dy, scale);
    if (gesture === "close") onClose();
    else if (gesture === "next" && safeImages.length > 1) go(1);
    else if (gesture === "prev" && safeImages.length > 1) go(-1);
  }

  if (typeof document === "undefined") return null;

  const currentSrc = safeImages[index] ?? safeImages[0]!;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} (${index + 1} / ${safeImages.length})`}
      tabIndex={-1}
      className={cn(
        "fixed inset-0 z-50 flex flex-col bg-slate-950/94 text-white transition-opacity duration-200 focus:outline-none",
        entered ? "opacity-100" : "opacity-0"
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums">
          {index + 1} / {safeImages.length}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyZoom(scale - 0.5)}
            disabled={scale <= 1}
            aria-label={t("zoomOut")}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
          >
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => applyZoom(scale + 0.5)}
            disabled={scale >= 3}
            aria-label={t("zoomIn")}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
          >
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
          {scale > 1 ? (
            <button
              type="button"
              onClick={resetZoom}
              aria-label={t("resetZoom")}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeLightbox")}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main image stage */}
      <div
        ref={stageRef}
        className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-2"
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {safeImages.length > 1 ? (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={t("prevPhoto")}
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white ring-1 ring-white/20 transition-colors hover:bg-slate-900 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
        ) : null}

        <div
          ref={imgWrapRef}
          className="relative max-h-[76vh] max-w-[90vw] select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentSrc}
            alt={`${alt} (${index + 1})`}
            draggable={false}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            }}
            className="max-h-[76vh] max-w-[90vw] rounded-xl object-contain transition-transform duration-150 ease-out"
          />
        </div>

        {safeImages.length > 1 ? (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={t("nextPhoto")}
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white ring-1 ring-white/20 transition-colors hover:bg-slate-900 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none"
          >
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Thumbnail strip */}
      {safeImages.length > 1 ? (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 pb-4 pt-2">
          {safeImages.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => {
                setIndex(idx);
                resetZoom();
              }}
              aria-label={`${alt} (${idx + 1})`}
              aria-pressed={idx === index}
              className={cn(
                "relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border transition-opacity focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none",
                idx === index
                  ? "border-sky-400 opacity-100 ring-2 ring-sky-400/50"
                  : "border-white/20 opacity-60 hover:opacity-90"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>,
    document.body
  );
}
