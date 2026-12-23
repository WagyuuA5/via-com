import { describe, expect, it } from "vitest";
import {
  clampPan,
  clampZoom,
  classifySwipeGesture,
  computeFlipDelta,
  wrapIndex,
} from "../lightbox-math";

describe("Lightbox pure math (Phase 13B)", () => {
  it("computes FLIP delta between thumbnail and target center", () => {
    const delta = computeFlipDelta(
      { left: 20, top: 100, width: 200, height: 150 },
      { left: 100, top: 100, width: 800, height: 600 }
    );
    // origin center (120, 175), target center (500, 400)
    expect(delta.dx).toBe(-380);
    expect(delta.dy).toBe(-225);
    expect(delta.scaleX).toBe(0.25);
    expect(delta.scaleY).toBe(0.25);
  });

  it("clamps zoom scale within [1, 3]", () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(2.25)).toBe(2.25);
    expect(clampZoom(5)).toBe(3);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("clamps pan offset based on scale and container dimensions", () => {
    expect(clampPan(200, -200, 1, 800, 600)).toEqual({ x: 0, y: 0 });
    // At scale 2, maxX = 400, maxY = 300
    expect(clampPan(500, -450, 2, 800, 600)).toEqual({ x: 400, y: -300 });
    expect(clampPan(120, 80, 2, 800, 600)).toEqual({ x: 120, y: 80 });
  });

  it("classifies horizontal swipe navigation and downward close gesture", () => {
    expect(classifySwipeGesture(-80, 10, 1)).toBe("next");
    expect(classifySwipeGesture(80, -10, 1)).toBe("prev");
    expect(classifySwipeGesture(10, 90, 1)).toBe("close");
    expect(classifySwipeGesture(20, 15, 1)).toBe("none");
    // Disabled while zoomed in
    expect(classifySwipeGesture(-120, 0, 2)).toBe("none");
  });

  it("wraps photo index cyclically", () => {
    expect(wrapIndex(-1, 4)).toBe(3);
    expect(wrapIndex(4, 4)).toBe(0);
    expect(wrapIndex(2, 4)).toBe(2);
  });
});
