/**
 * Matematika murni untuk Lightbox tanpa dependensi eksternal (Fase 13B):
 * - Transisi elemen-bersama FLIP (transform + opacity)
 * - Batas zoom & panning (clamp)
 * - Klasifikasi gestur geser (navigasi kiri/kanan, tutup geser ke bawah)
 */

export type RectLike = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type FlipDelta = {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
};

export function computeFlipDelta(
  origin: RectLike,
  target: RectLike
): FlipDelta {
  const safeTargetW = Math.max(target.width, 1);
  const safeTargetH = Math.max(target.height, 1);
  const originCenterX = origin.left + origin.width / 2;
  const originCenterY = origin.top + origin.height / 2;
  const targetCenterX = target.left + target.width / 2;
  const targetCenterY = target.top + target.height / 2;

  return {
    dx: Math.round(originCenterX - targetCenterX),
    dy: Math.round(originCenterY - targetCenterY),
    scaleX: Number(Math.max(0.05, Math.min(2, origin.width / safeTargetW)).toFixed(4)),
    scaleY: Number(Math.max(0.05, Math.min(2, origin.height / safeTargetH)).toFixed(4)),
  };
}

export function clampZoom(scale: number, min = 1, max = 3): number {
  if (!Number.isFinite(scale)) return min;
  return Math.max(min, Math.min(max, Number(scale.toFixed(3))));
}

export function clampPan(
  x: number,
  y: number,
  scale: number,
  containerWidth: number,
  containerHeight: number
): { x: number; y: number } {
  if (scale <= 1) return { x: 0, y: 0 };
  const maxX = Math.max(0, ((scale - 1) * containerWidth) / 2);
  const maxY = Math.max(0, ((scale - 1) * containerHeight) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

export type SwipeGesture = "next" | "prev" | "close" | "none";

export function classifySwipeGesture(
  dx: number,
  dy: number,
  scale: number,
  thresholdPx = 48
): SwipeGesture {
  if (scale > 1.01) return "none";
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absY > thresholdPx && dy > 0 && absY > absX * 1.25) {
    return "close";
  }
  if (absX > thresholdPx && absX > absY * 1.2) {
    return dx < 0 ? "next" : "prev";
  }
  return "none";
}

export function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}
