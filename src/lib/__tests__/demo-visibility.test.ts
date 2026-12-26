import { describe, expect, it } from "vitest";
import { filterDemoRows, isDemoAllowedInEnv } from "@/lib/demo-visibility";

describe("demo data visibility — fail-closed on any host (Section 8.7 & Phase 17)", () => {
  const sample = [
    { id: "1", name: "Perusahaan Contoh A", isDemo: true },
    { id: "2", name: "Klien Nyata", isDemo: false },
  ];

  it("hides is_demo rows by default when SHOW_DEMO_DATA is unset on any host", () => {
    expect(isDemoAllowedInEnv({})).toBe(false);
    expect(isDemoAllowedInEnv({ SHOW_DEMO_DATA: "0" })).toBe(false);
    expect(isDemoAllowedInEnv({ CONTEXT: "deploy-preview" })).toBe(false);
    const out = filterDemoRows(sample, {});
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("2");
  });

  it("always hides is_demo rows in production on Netlify, Vercel, or generic host even if SHOW_DEMO_DATA=1", () => {
    expect(
      isDemoAllowedInEnv({ SHOW_DEMO_DATA: "1", CONTEXT: "production" })
    ).toBe(false);
    expect(
      isDemoAllowedInEnv({ SHOW_DEMO_DATA: "1", APP_ENV: "production" })
    ).toBe(false);
    expect(
      isDemoAllowedInEnv({ SHOW_DEMO_DATA: "1", VERCEL_ENV: "production" })
    ).toBe(false);
    expect(
      isDemoAllowedInEnv({ SHOW_DEMO_DATA: "1", NODE_ENV: "production" })
    ).toBe(false);
    expect(
      filterDemoRows(sample, { SHOW_DEMO_DATA: "1", CONTEXT: "production" })
    ).toHaveLength(1);
  });

  it("allows is_demo rows only when SHOW_DEMO_DATA=1 and not production", () => {
    expect(
      isDemoAllowedInEnv({ SHOW_DEMO_DATA: "1", NODE_ENV: "development" })
    ).toBe(true);
    expect(
      isDemoAllowedInEnv({
        SHOW_DEMO_DATA: "1",
        NODE_ENV: "production",
        CONTEXT: "deploy-preview",
      })
    ).toBe(true);
    expect(
      filterDemoRows(sample, { SHOW_DEMO_DATA: "1", NODE_ENV: "development" })
    ).toHaveLength(2);
  });
});
