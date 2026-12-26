import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/middleware", () => ({
  default: () => () => NextResponse.next(),
}));

import {
  adminRegisterSchema,
  adminResetPasswordSchema,
  registerSchema,
} from "@/features/auth/schemas";
import { handleMiddleware } from "@/middleware";

const DUAL_HOST_ENV = {
  NODE_ENV: "production" as const,
  PUBLIC_HOST: "viacomputama.netlify.app",
  ADMIN_HOST: "admin-viacomputama.netlify.app",
  NEXT_PUBLIC_SITE_URL: "https://viacomputama.netlify.app",
};

function makeRequest(host: string, pathAndSearch: string): NextRequest {
  return new NextRequest(`https://${host}${pathAndSearch}`, {
    headers: { host },
  });
}

describe("Fase 22 — Daftar Admin Sederhana (Host Separation & Schema Guards)", () => {
  it("menolak /daftar dan /admin-auth/daftar di host pelanggan dengan 404", async () => {
    const validHex = "a".repeat(64);
    for (const p of [
      "/daftar",
      `/daftar?token=${validHex}`,
      "/en/daftar",
      "/id/daftar",
      "/admin-auth/daftar",
      "/admin/daftar",
    ]) {
      const res = await handleMiddleware(
        makeRequest("viacomputama.netlify.app", p),
        DUAL_HOST_ENV,
        { runUpdateSession: async (_req, base) => base! }
      );
      expect(res.status, `Public host ${p} must be 404`).toBe(404);
    }
  });

  it("menolak /daftar di host admin bila tanpa token atau format token tidak valid (404)", async () => {
    for (const p of [
      "/daftar",
      "/daftar?token=",
      "/daftar?token=pendek123",
      "/daftar?token=zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",
    ]) {
      const res = await handleMiddleware(
        makeRequest("admin-viacomputama.netlify.app", p),
        DUAL_HOST_ENV,
        { runUpdateSession: async (_req, base) => base! }
      );
      expect(res.status, `Admin host ${p} without valid 64-hex token must be 404`).toBe(404);
    }
  });

  it("me-rewrite /daftar?token=<64-hex> di host admin ke /admin-auth/daftar dengan header noindex", async () => {
    const validHex = "b".repeat(64);
    const res = await handleMiddleware(
      makeRequest("admin-viacomputama.netlify.app", `/daftar?token=${validHex}`),
      DUAL_HOST_ENV,
      { runUpdateSession: async (_req, base) => base! }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-rewrite")).toContain(
      `/admin-auth/daftar?token=${validHex}`
    );
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("mewajibkan kata sandi admin minimal 12 karakter dan menolak isian email/role dari browser", () => {
    const validHex = "c".repeat(64);

    // < 12 karakter ditolak
    expect(
      adminRegisterSchema.safeParse({
        token: validHex,
        fullName: "Admin Utama",
        password: "Sandi11Kar!",
        confirmPassword: "Sandi11Kar!",
      }).success
    ).toBe(false);

    expect(
      adminResetPasswordSchema.safeParse({
        password: "Sandi11Kar!",
        confirmPassword: "Sandi11Kar!",
      }).success
    ).toBe(false);

    // >= 12 karakter diterima & properti asing (email, role, companyName, phone) dibuang Zod
    const parsed = adminRegisterSchema.safeParse({
      token: validHex,
      fullName: "Admin Utama",
      password: "SandiAdmin12Karakter!",
      confirmPassword: "SandiAdmin12Karakter!",
      email: "attacker@evil.test",
      role: "admin",
      companyName: "PT Palsu",
      phone: "08123",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(Object.keys(parsed.data).sort()).toEqual([
        "confirmPassword",
        "fullName",
        "password",
        "token",
      ]);
    }
  });

  it("mempertahankan skema daftar pelanggan tanpa perubahan dan membuang percobaan injeksi role", () => {
    const parsed = registerSchema.safeParse({
      fullName: "Pelanggan Biasa",
      companyName: "PT Mitra",
      phone: "08123456789",
      email: "pelanggan@contoh.id",
      password: "Sandi8Kr!",
      confirmPassword: "Sandi8Kr!",
      role: "admin",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect("role" in parsed.data).toBe(false);
    }
  });
});
