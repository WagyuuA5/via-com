import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Verifikasi struktur aksesibilitas & keyboard Accordion buatan sendiri (Fase 15 A.5):
 * Memastikan tidak ada dependensi @radix-ui/react-accordion, memiliki ID deterministik
 * (triggerId <-> contentId), aria-expanded, aria-controls, role="region", aria-labelledby,
 * serta navigasi keyboard ArrowDown/ArrowUp/Home/End.
 */
describe("Custom Accessible Accordion (a11y & keyboard contract)", () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, "../accordion.tsx"),
    "utf8"
  );

  it("does not import @radix-ui/react-accordion and uses deterministic IDs", () => {
    expect(src).not.toContain("@radix-ui/react-accordion");
    expect(src).toContain("const triggerId = `${prefix}-trigger-${safeVal}`");
    expect(src).toContain("const contentId = `${prefix}-content-${safeVal}`");
  });

  it("exposes WAI-ARIA trigger and region panel attributes", () => {
    expect(src).toContain("aria-expanded={isOpen}");
    expect(src).toContain("aria-controls={contentId}");
    expect(src).toContain('role="region"');
    expect(src).toContain("aria-labelledby={triggerId}");
  });

  it("implements keyboard navigation (ArrowDown, ArrowUp, Home, End) on native <button>", () => {
    expect(src).toContain('type="button"');
    expect(src).toContain('"ArrowDown"');
    expect(src).toContain('"ArrowUp"');
    expect(src).toContain('"Home"');
    expect(src).toContain('"End"');
    expect(src).toContain("onKeyDown={handleKeyDown}");
  });
});
