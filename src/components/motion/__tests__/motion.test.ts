import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectMotionMode } from "../detect-motion";

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Customer motion system (Fase 11A)", () => {
  it("returns 'full' on capable device without reduced motion", () => {
    expect(
      detectMotionMode({
        prefersReduced: false,
        search: "",
        navigatorHints: { hardwareConcurrency: 8, deviceMemory: 8, connection: { saveData: false } },
      })
    ).toBe("full");
  });

  it("returns 'off' when ?motion=off query parameter is set", () => {
    expect(
      detectMotionMode({
        prefersReduced: false,
        search: "?motion=off",
        navigatorHints: { hardwareConcurrency: 8, deviceMemory: 8 },
      })
    ).toBe("off");
  });

  it("returns 'reduced' when prefers-reduced-motion is active", () => {
    expect(
      detectMotionMode({
        prefersReduced: true,
        search: "",
        navigatorHints: { hardwareConcurrency: 8, deviceMemory: 8 },
      })
    ).toBe("reduced");
  });

  it("returns 'lite' on low CPU (<=4 cores), low memory (<=4GB), or saveData", () => {
    expect(
      detectMotionMode({
        prefersReduced: false,
        search: "",
        navigatorHints: { hardwareConcurrency: 4, deviceMemory: 8 },
      })
    ).toBe("lite");

    expect(
      detectMotionMode({
        prefersReduced: false,
        search: "",
        navigatorHints: { hardwareConcurrency: 8, deviceMemory: 4 },
      })
    ).toBe("lite");

    expect(
      detectMotionMode({
        prefersReduced: false,
        search: "",
        navigatorHints: { hardwareConcurrency: 8, deviceMemory: 8, connection: { saveData: true } },
      })
    ).toBe("lite");
  });

  it("never imports motion components or motion.css in admin routes or components", () => {
    const adminDirs = [
      path.resolve(process.cwd(), "src/app/(admin)"),
      path.resolve(process.cwd(), "src/app/(admin-auth)"),
      path.resolve(process.cwd(), "src/components/admin"),
      path.resolve(process.cwd(), "src/features/admin"),
    ];
    const violations: string[] = [];
    for (const dir of adminDirs) {
      for (const file of walkFiles(dir)) {
        const src = fs.readFileSync(file, "utf8");
        if (src.includes("components/motion") || src.includes("styles/motion.css")) {
          violations.push(path.relative(process.cwd(), file));
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
