import { describe, expect, it } from "vitest";
import {
  checkAdminRouteFile,
  checkServerActionFile,
  scanAdminGuards,
} from "../../../../scripts/check-admin-guards.mjs";

describe("check-admin-guards script", () => {
  it("passes when page.tsx calls requireAdmin()", () => {
    const res = checkAdminRouteFile(
      "src/app/(admin)/admin/test/page.tsx",
      `import { requireAdmin } from "@/features/admin/guard";
       export default async function Page() { await requireAdmin(); return null; }`,
    );
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("fails when page.tsx only has requireAdmin in a comment", () => {
    const res = checkAdminRouteFile(
      "src/app/(admin)/admin/test/page.tsx",
      `// await requireAdmin();
       export default async function Page() { return null; }`,
    );
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("tidak memanggil requireAdmin()");
  });

  it("checks every exported HTTP handler in route.ts", () => {
    const res = checkAdminRouteFile(
      "src/app/(admin)/admin/api/route.ts",
      `export async function GET() { await requireAdmin(); return Response.json({}); }
       export async function POST() { return Response.json({}); }`,
    );
    expect(res.ok).toBe(false);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]).toContain("[POST]");
  });

  it("fails when one exported Server Action omits requireAdmin()", () => {
    const res = checkServerActionFile(
      "src/features/admin/actions-sample.ts",
      `"use server";
       export async function safeAction() { await requireAdmin({ mode: "throw" }); }
       export async function unsafeAction() { return { ok: true }; }`,
    );
    expect(res.ok).toBe(false);
    expect(res.actions).toEqual(["safeAction", "unsafeAction"]);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]).toContain("[unsafeAction]");
  });

  it("ignores non-'use server' files", () => {
    const res = checkServerActionFile(
      "src/features/admin/utils.ts",
      `export async function helper() { return 1; }`,
    );
    expect(res.isUseServer).toBe(false);
    expect(res.ok).toBe(true);
  });

  it("passes against the live repository", () => {
    const res = scanAdminGuards(process.cwd());
    expect(res.ok).toBe(true);
    expect(res.counts.pages).toBeGreaterThanOrEqual(17);
    expect(res.counts.layouts).toBeGreaterThanOrEqual(1);
    expect(res.counts.actions).toBeGreaterThanOrEqual(21);
  });
});
