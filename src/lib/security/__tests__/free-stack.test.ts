import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_DEPENDENCIES,
  ALLOWED_ENV_VARS,
  auditFreeStack,
  parseEnvExampleKeys,
// @ts-expect-error -- ESM script tanpa deklarasi .d.ts
} from "../../../../scripts/check-free-stack.mjs";

describe("check-free-stack cost guard (Phase 12 Part 3.3)", () => {
  it("passes on the real repository package.json and .env.example", () => {
    const root = process.cwd();
    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, "package.json"), "utf8")
    ) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const envKeys = parseEnvExampleKeys(
      fs.readFileSync(path.join(root, ".env.example"), "utf8")
    );

    const res = auditFreeStack({
      dependencies: pkg.dependencies ?? {},
      devDependencies: pkg.devDependencies ?? {},
      envVars: envKeys,
    });

    expect(res.ok, res.violations.join("\n")).toBe(true);
    expect(res.violations).toEqual([]);
  });

  it("blocks unlisted paid packages and paid env vars", () => {
    const res = auditFreeStack({
      dependencies: { stripe: "^17.0.0", "@sentry/nextjs": "^8.0.0" },
      devDependencies: {},
      envVars: ["STRIPE_SECRET_KEY", "SENTRY_DSN", "MIDTRANS_SERVER_KEY"],
    });

    expect(res.ok).toBe(false);
    expect(res.violations.length).toBe(5);
    expect(res.violations.join("\n")).toContain("stripe");
    expect(res.violations.join("\n")).toContain("STRIPE_SECRET_KEY");
  });

  it("allows an explicitly allowlisted package or env var", () => {
    const customDeps = new Set([...ALLOWED_DEPENDENCIES, "my-free-helper"]);
    const customEnvs = new Set([...ALLOWED_ENV_VARS, "MY_FREE_FLAG"]);

    const res = auditFreeStack({
      dependencies: { "my-free-helper": "1.0.0" },
      devDependencies: {},
      envVars: ["MY_FREE_FLAG"],
      allowedDeps: customDeps,
      allowedEnvVars: customEnvs,
    });

    expect(res.ok).toBe(true);
  });
});
