import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const A11Y_ROUTES = [
  "/",
  "/sewa",
  "/beli",
  "/penawaran",
  "/pengantaran",
  "/garansi",
  "/kontak",
  "/blog",
  "/login",
  "/register",
] as const;

test.describe("10A-B Aksesibilitas WCAG 2.1 AA (@axe-core/playwright)", () => {
  for (const route of A11Y_ROUTES) {
    test(`0 pelanggaran serious/critical pada ${route}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const res = await page.goto(route, { waitUntil: "networkidle" });
      expect(res?.status()).toBe(200);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );

      if (blocking.length > 0) {
        const summary = blocking
          .map(
            (v) =>
              `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes -> ${v.nodes
                .slice(0, 2)
                .map((n) => n.target.join(" "))
                .join("; ")})`
          )
          .join("\n");
        expect(blocking, `A11y violations on ${route}:\n${summary}`).toEqual([]);
      }
    });
  }
});
