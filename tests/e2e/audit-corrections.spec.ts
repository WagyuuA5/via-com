import { test, expect } from "@playwright/test";

const ID_DAYS_RE = /\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)\b/;
const EN_DAYS_RE = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/;

test.describe("Phase 12 Part 1 — Audit Corrections (Locale Leakage, Map, Multi-width CLS)", () => {
  test("1.1 /en and /en/kontak have no Indonesian weekday names; / and /kontak have no English weekday names", async ({
    page,
  }) => {
    for (const enPath of ["/en", "/en/kontak"]) {
      await page.goto(enPath, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      expect(text, `Indonesian day leaked on ${enPath}`).not.toMatch(ID_DAYS_RE);
    }

    await page.context().clearCookies();

    for (const idPath of ["/", "/kontak"]) {
      await page.goto(idPath, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      expect(text, `English day leaked on ${idPath}`).not.toMatch(EN_DAYS_RE);
    }
  });

  test("1.3a Leaflet map exposes text alternative before load and loads on click/keyboard focus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengantaran", { waitUntil: "domcontentloaded" });

    // Text alternative is available in DOM before map is activated
    const summary = page.locator("details summary").first();
    await expect(summary).toBeVisible();

    // Activate button or map container exists; clicking activates Leaflet
    const activateBtn = page.locator("[data-map-activate]");
    if (await activateBtn.isVisible().catch(() => false)) {
      await activateBtn.click();
    }
    await expect(page.locator(".leaflet-container")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("1.3c Zero/minimal CLS (<= 0.02) at widths 360, 390, 768, 1440 for /pengantaran, /kontak, /penawaran", async ({
    browser,
    baseURL,
  }) => {
    const widths = [360, 390, 768, 1440];
    const routes = ["/pengantaran", "/kontak", "/penawaran"];

    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: 844 },
      });
      await context.addInitScript(() => {
        (window as unknown as { __cls?: number }).__cls = 0;
        (window as unknown as { __clsLog?: string[] }).__clsLog = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<{
            value?: number;
            hadRecentInput?: boolean;
            sources?: Array<{ node?: Element | null }>;
          }>) {
            if (!entry.hadRecentInput && typeof entry.value === "number") {
              (window as unknown as { __cls: number }).__cls += entry.value;
              const tags = (entry.sources ?? [])
                .map((s) => {
                  const n = s.node;
                  return n
                    ? `${n.tagName}.${String(n.className).slice(0, 40)}`
                    : "?";
                })
                .join(",");
              (window as unknown as { __clsLog: string[] }).__clsLog.push(
                `${entry.value.toFixed(4)}[${tags}]`
              );
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
      });

      const page = await context.newPage();
      for (const route of routes) {
        await page.goto(`${baseURL ?? ""}${route}`, {
          waitUntil: "networkidle",
        });
        await page.waitForTimeout(450);
        const { cls, detail } = await page.evaluate(() => ({
          cls: (window as unknown as { __cls?: number }).__cls ?? 0,
          detail: (window as unknown as { __clsLog?: string[] }).__clsLog ?? [],
        }));
        expect(
          cls,
          `CLS on ${route} at width ${width}px was ${cls} (${detail.join("; ")})`
        ).toBeLessThanOrEqual(0.02);
      }
      await context.close();
    }
  });
});
