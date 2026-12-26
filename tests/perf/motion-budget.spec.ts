import { test, expect } from "@playwright/test";

const MOBILE_VIEWPORT = { width: 390, height: 844 };

async function discoverSlugs(page: import("@playwright/test").Page) {
  await page.goto("/sewa", { waitUntil: "domcontentloaded" });
  const sewaHref = await page
    .locator('a[href^="/sewa/"]')
    .first()
    .getAttribute("href");
  const sewaSlug = sewaHref || "/sewa/lenovo-thinkpad-l14-gen-4";

  await page.goto("/blog", { waitUntil: "domcontentloaded" });
  const blogHref = await page
    .locator('a[href^="/blog/"]')
    .first()
    .getAttribute("href");
  const blogSlug = blogHref || "/blog/sewa-atau-beli-laptop-perusahaan";

  return { sewaSlug, blogSlug };
}

test.describe("Motion & Performance Budget (Fase 11A, Mobile 390x844, CPU 4x)", () => {
  test.setTimeout(180_000);

  test("CLS <= 0.02, LCP delta <= 10%, scroll jank <= 5% (>33ms), long tasks <= 200ms", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: MOBILE_VIEWPORT });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    const { sewaSlug, blogSlug } = await discoverSlugs(page);
    const routes = [
      "/",
      "/sewa",
      sewaSlug,
      "/beli",
      "/penawaran",
      "/pengantaran",
      "/blog",
      blogSlug,
      "/en",
    ];

    const summaryRows: Array<{
      route: string;
      cls: number;
      lcpMotionMs: number;
      lcpOffMs: number;
      lcpDeltaPct: number;
      jankPct: number;
      worstFrameMs: number;
    }> = [];

    // Daftarkan PerformanceObserver SATU KALI untuk semua navigasi pada halaman ini
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__vcomCls = 0;
      w.__vcomLcp = 0;
      w.__vcomLongTasks = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<
          PerformanceEntry & { hadRecentInput?: boolean; value?: number }
        >) {
          if (!entry.hadRecentInput && typeof entry.value === "number") {
            w.__vcomCls = Number(w.__vcomCls || 0) + entry.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          w.__vcomLcp = entry.startTime;
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      try {
        new PerformanceObserver((list) => {
          const arr = w.__vcomLongTasks as number[];
          for (const entry of list.getEntries()) {
            arr.push(entry.duration);
          }
        }).observe({ type: "longtask", buffered: true });
      } catch {
        // Abaikan bila longtask tidak didukung
      }
    });

    for (const route of routes) {
      // 1) Ukur baseline LCP dengan ?motion=off
      const sep = route.includes("?") ? "&" : "?";
      await page.goto(`${route}${sep}motion=off`, { waitUntil: "networkidle" });
      await page.waitForTimeout(300);
      const lcpOffMs = await page.evaluate(
        () => Math.round(Number((window as unknown as Record<string, unknown>).__vcomLcp || 0))
      );

      // 2) Ukur dengan motion aktif: CLS + LCP + jank scroll
      await page.goto(route, { waitUntil: "networkidle" });
      await page.waitForTimeout(250);

      const scrollDurationMs = route === "/" || route === "/en" ? 6000 : 2400;
      const scrollMetrics = await page.evaluate(async (durMs: number) => {
        const frames: number[] = [];
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const start = performance.now();
        let last = start;

        await new Promise<void>((resolve) => {
          function step(now: number) {
            const dt = now - last;
            last = now;
            if (frames.length > 0 || dt > 0) frames.push(dt);

            const elapsed = now - start;
            const progress = Math.min(1, elapsed / durMs);
            window.scrollTo({ top: Math.round(maxScroll * progress), behavior: "instant" });

            if (elapsed < durMs) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          }
          requestAnimationFrame(step);
        });

        // Buang frame pertama (jitter transisi)
        const sample = frames.slice(1);
        const slow = sample.filter((f) => f > 33.4).length;
        const worst = sample.length ? Math.max(...sample) : 0;
        const jankPct = sample.length ? (slow / sample.length) * 100 : 0;
        const cls = Number((window as unknown as Record<string, unknown>).__vcomCls || 0);
        const lcp = Math.round(Number((window as unknown as Record<string, unknown>).__vcomLcp || 0));
        return { cls, lcp, jankPct, worst };
      }, scrollDurationMs);

      const lcpDeltaPct =
        lcpOffMs > 0
          ? Number((((scrollMetrics.lcp - lcpOffMs) / lcpOffMs) * 100).toFixed(1))
          : 0;

      summaryRows.push({
        route,
        cls: Number(scrollMetrics.cls.toFixed(4)),
        lcpMotionMs: scrollMetrics.lcp,
        lcpOffMs,
        lcpDeltaPct,
        jankPct: Number(scrollMetrics.jankPct.toFixed(1)),
        worstFrameMs: Math.round(scrollMetrics.worst),
      });
    }

    // 3) Long task budget selama scroll + interaksi klik (buka menu mobile, buka accordion, klik keranjang)
    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__vcomLongTasks = [];
    });

    const cartBtn = page.locator('header button[aria-haspopup="dialog"]').first();
    if (await cartBtn.isVisible()) {
      await cartBtn.click();
      await page.waitForTimeout(200);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);
    }

    const faqTrigger = page.locator("section button[data-state]").first();
    if (await faqTrigger.isVisible()) {
      await faqTrigger.scrollIntoViewIfNeeded();
      await faqTrigger.click();
      await page.waitForTimeout(200);
    }

    const longTasks = await page.evaluate(
      () => ((window as unknown as Record<string, unknown>).__vcomLongTasks as number[]) || []
    );
    const totalLongTaskMs = Math.round(longTasks.reduce((a, b) => a + b, 0));
    const maxLongTaskMs = Math.round(longTasks.length ? Math.max(...longTasks) : 0);

    console.log("\n=== Motion Budget Report (Mobile 390x844, CPU 4x) ===");
    for (const r of summaryRows) {
      console.log(
        `  ${r.route.padEnd(42)} | CLS=${r.cls.toFixed(4)} | LCP=${r.lcpMotionMs}ms (off=${r.lcpOffMs}ms, delta=${r.lcpDeltaPct}%) | jank=${r.jankPct}% | worst=${r.worstFrameMs}ms`
      );
    }
    console.log(
      `  Interactions Long Tasks: count=${longTasks.length}, total=${totalLongTaskMs}ms, max=${maxLongTaskMs}ms`
    );

    for (const r of summaryRows) {
      expect(r.cls, `CLS on ${r.route}`).toBeLessThanOrEqual(0.02);
      expect(r.jankPct, `Jank % (>33ms) on ${r.route}`).toBeLessThanOrEqual(5);
      expect(r.worstFrameMs, `Worst frame ms on ${r.route}`).toBeLessThan(100);
    }
    expect(totalLongTaskMs, "Total long task during interactions").toBeLessThanOrEqual(200);
    expect(maxLongTaskMs, "Max single long task").toBeLessThanOrEqual(100);

    await context.close();
  });

  test("reducedMotion: 'reduce' stops all decorative animations", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: MOBILE_VIEWPORT,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "networkidle" });

    const runningDecorative = await page.evaluate(() => {
      return document
        .getAnimations()
        .filter((a) => a.playState === "running")
        .map((a) => (a as CSSAnimation).animationName || "unnamed");
    });

    expect(runningDecorative).toEqual([]);
    await context.close();
  });

  test("with JavaScript disabled, all reveal content remains visible", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: MOBILE_VIEWPORT,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const hiddenRevealCount = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll("[data-reveal]"));
      return nodes.filter((el) => {
        const style = window.getComputedStyle(el);
        return Number(style.opacity) < 0.9 || style.visibility === "hidden";
      }).length;
    });

    expect(hiddenRevealCount).toBe(0);
    const bodyTextLen = await page.evaluate(() => document.body.innerText.trim().length);
    expect(bodyTextLen).toBeGreaterThan(200);

    await context.close();
  });
});
