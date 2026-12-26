import { test, expect } from "@playwright/test";

test.describe("Phase 13B — Lightbox & Quick View Perf Budget (Mobile 390x844, CPU 4x)", () => {
  test("Lightbox & Quick View open/close stay within <= 100ms long task and <= 5% jank", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto("/sewa", { waitUntil: "networkidle" });
    const zoomBtn = page.getByRole("button", { name: /perbesar foto/i }).first();
    if ((await zoomBtn.count()) === 0) {
      test.skip(true, "No products available in /sewa");
      return;
    }
    // Biarkan idle prefetch selesai sebelum mengukur interaksi buka Lightbox & Quick View
    await page.waitForTimeout(1200);

    // Install longtask & rAF frame tracker
    await page.evaluate(() => {
      const perfState = {
        longTasks: [] as number[],
        frames: [] as number[],
        running: true,
      };
      (window as unknown as { __perf?: typeof perfState }).__perf = perfState;
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            perfState.longTasks.push(Math.round(entry.duration));
          }
        });
        obs.observe({ entryTypes: ["longtask"] });
      } catch {
        // unsupported
      }
      let last = performance.now();
      function tick(now: number) {
        if (!perfState.running) return;
        perfState.frames.push(Math.round(now - last));
        last = now;
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });

    // 1. Open & close Lightbox
    await zoomBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(450);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.waitForTimeout(200);

    // 2. Open & close Quick View
    const quickBtn = page.getByRole("button", { name: /lihat cepat/i }).first();
    await quickBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(450);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.waitForTimeout(200);

    const metrics = await page.evaluate(() => {
      const s = (
        window as unknown as {
          __perf?: { longTasks: number[]; frames: number[]; running: boolean };
        }
      ).__perf ?? { longTasks: [], frames: [], running: false };
      s.running = false;
      const totalFrames = s.frames.length;
      const jankFrames = s.frames.filter((d) => d > 33).length;
      const jankPct = totalFrames > 0 ? Number(((jankFrames / totalFrames) * 100).toFixed(1)) : 0;
      const worstFrame = s.frames.length > 0 ? Math.max(...s.frames) : 0;
      const maxLongTask = s.longTasks.length > 0 ? Math.max(...s.longTasks) : 0;
      const totalLongTask = s.longTasks.reduce((a, b) => a + b, 0);
      return {
        longTaskCount: s.longTasks.length,
        maxLongTask,
        totalLongTask,
        totalFrames,
        jankFrames,
        jankPct,
        worstFrame,
      };
    });

    console.log(
      `=== Lightbox & QuickView Perf (390x844, CPU 4x) ===\n` +
        `  longTasks=${metrics.longTaskCount} (max=${metrics.maxLongTask}ms, total=${metrics.totalLongTask}ms) | ` +
        `jank=${metrics.jankPct}% (${metrics.jankFrames}/${metrics.totalFrames} frames >33ms) | worstFrame=${metrics.worstFrame}ms`
    );

    expect(metrics.maxLongTask).toBeLessThanOrEqual(100);
    expect(metrics.jankPct).toBeLessThanOrEqual(5);
  });
});
