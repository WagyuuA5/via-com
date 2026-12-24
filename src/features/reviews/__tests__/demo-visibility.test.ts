import { describe, expect, it } from "vitest";
import { filterDemoRows, isDemoAllowedInEnv } from "@/lib/demo-visibility";

describe("demo data visibility (Section 8.7)", () => {
  const sample = [
    { id: "1", name: "Perusahaan Contoh A", isDemo: true },
    { id: "2", name: "Klien Nyata", isDemo: false },
  ];

  it("hides is_demo rows in production (VERCEL_ENV=production)", () => {
    expect(isDemoAllowedInEnv("production")).toBe(false);
    const out = filterDemoRows(sample, "production");
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("2");
  });

  it("allows is_demo rows in local development (VERCEL_ENV undefined) and preview", () => {
    expect(isDemoAllowedInEnv(undefined)).toBe(true);
    expect(isDemoAllowedInEnv("preview")).toBe(true);
    expect(filterDemoRows(sample, undefined)).toHaveLength(2);
    expect(filterDemoRows(sample, "preview")).toHaveLength(2);
  });
});
