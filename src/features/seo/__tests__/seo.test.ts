import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildPageAlternates } from "../alternates";
import {
  buildLocalizedSitemapEntry,
  PUBLIC_STATIC_PATHS,
} from "../sitemap-builder";

const EXCLUDED_TOP_NAMESPACES = new Set(["admin", "adminLayout"]);

function collectKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!prefix && EXCLUDED_TOP_NAMESPACES.has(k)) continue;
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

describe("Technical SEO, sitemap builder, and i18n key parity", () => {
  it("builds paired id/en sitemap entries with hreflang alternates", () => {
    const entries = buildLocalizedSitemapEntry("https://v-com.id", "/sewa");
    expect(entries).toHaveLength(2);
    expect(entries[0]?.url).toBe("https://v-com.id/sewa");
    expect(entries[1]?.url).toBe("https://v-com.id/en/sewa");
    expect(entries[0]?.alternates?.languages).toEqual({
      id: "https://v-com.id/sewa",
      en: "https://v-com.id/en/sewa",
      "x-default": "https://v-com.id/sewa",
    });
    expect(PUBLIC_STATIC_PATHS).toContain("/blog");
    expect(PUBLIC_STATIC_PATHS).toContain("/syarat-sewa");
  });

  it("builds canonical and hreflang alternates per locale", () => {
    const altId = buildPageAlternates("/pengantaran", "id");
    const altEn = buildPageAlternates("/pengantaran", "en");
    expect(String(altId.canonical)).toMatch(/\/pengantaran$/);
    expect(String(altEn.canonical)).toMatch(/\/en\/pengantaran$/);
  });

  it("maintains 100% key parity between id.json and en.json", () => {
    const idJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/messages/id.json"), "utf8")
    );
    const enJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/messages/en.json"), "utf8")
    );
    const idKeys = new Set(collectKeys(idJson));
    const enKeys = new Set(collectKeys(enJson));
    expect([...idKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !idKeys.has(k))).toEqual([]);
  });
});
