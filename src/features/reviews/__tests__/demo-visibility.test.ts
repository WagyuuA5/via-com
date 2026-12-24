import { describe, expect, it } from "vitest";
import { filterDemoRows, isDemoAllowedInEnv } from "@/lib/demo-visibility";

describe("demo data visibility — fail-closed (Section 8.7 & Stage 6A)", () => {
  const sample = [
    { id: "1", name: "Perusahaan Contoh A", isDemo: true },
    { id: "2", name: "Klien Nyata", isDemo: false },
  ];

  it("hides is_demo rows by default when SHOW_DEMO_DATA is unset on any host", () => {
    expect(isDemoAllowedInEnv(undefined, undefined)).toBe(false);
    expect(isDemoAllowedInEnv("0", undefined)).toBe(false);
    expect(isDemoAllowedInEnv(undefined, "preview")).toBe(false);
    const out = filterDemoRows(sample, undefined, undefined);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("2");
  });

  it("always hides is_demo rows in production even if SHOW_DEMO_DATA=1", () => {
    expect(isDemoAllowedInEnv("1", "production")).toBe(false);
    const out = filterDemoRows(sample, "1", "production");
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("2");
  });

  it("allows is_demo rows only when SHOW_DEMO_DATA=1 and not production", () => {
    expect(isDemoAllowedInEnv("1", undefined)).toBe(true);
    expect(isDemoAllowedInEnv("1", "preview")).toBe(true);
    expect(filterDemoRows(sample, "1", undefined)).toHaveLength(2);
    expect(filterDemoRows(sample, "1", "preview")).toHaveLength(2);
  });
});
