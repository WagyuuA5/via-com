import { describe, expect, it, vi } from "vitest";
import {
  buildRestrictedCorsHeaders,
  handleAdminUserAction,
  verifyCronSecret,
  type AdminUserActionDeps,
} from "../../../../supabase/functions/_shared/guards";

const VALID_SECRET = "a".repeat(64);
const ADMIN_ID = "22222222-2222-4222-8222-222222222001";
const TARGET_ID = "11111111-1111-4111-8111-111111111002";

function makeBaseDeps(
  overrides: Partial<AdminUserActionDeps> = {}
): AdminUserActionDeps {
  return {
    getCallerUser: vi.fn().mockResolvedValue({ id: ADMIN_ID }),
    isCallerAdmin: vi.fn().mockResolvedValue(true),
    getTargetProfile: vi.fn().mockResolvedValue({
      id: TARGET_ID,
      role: "user",
      anonymized_at: "2026-12-06T00:00:00Z",
    }),
    hasValidDeleteRequest: vi.fn().mockResolvedValue(true),
    getAuthUser: vi.fn().mockResolvedValue({
      id: TARGET_ID,
      email: "user@example.com",
    }),
    listMfaFactors: vi.fn().mockResolvedValue([{ id: "factor-1" }]),
    deleteMfaFactor: vi.fn().mockResolvedValue(undefined),
    updateAuthUser: vi.fn().mockResolvedValue({}),
    revokeUserSessions: vi.fn().mockResolvedValue(undefined),
    deleteUser: vi.fn().mockImplementation(() => {
      throw new Error("DILARANG MEMANGGIL deleteUser()!");
    }),
    writeAuditLog: vi.fn().mockResolvedValue(undefined),
    generateRandomPassword: () => "Rand-Pass-1234-Aa1!",
    ...overrides,
  };
}

describe("1.1 send-emails verifyCronSecret (fail-closed)", () => {
  it("menolak (503) bila EMAIL_CRON_SECRET kosong/tidak ada termasuk header kosong atau 'undefined'", () => {
    expect(verifyCronSecret("", "")).toEqual({
      ok: false,
      status: 503,
      reason: "secret_not_configured",
    });
    expect(verifyCronSecret("undefined", undefined)).toEqual({
      ok: false,
      status: 503,
      reason: "secret_not_configured",
    });
    expect(verifyCronSecret(VALID_SECRET, null)).toEqual({
      ok: false,
      status: 503,
      reason: "secret_not_configured",
    });
  });

  it("menolak (503) bila EMAIL_CRON_SECRET terlalu pendek (< 32 karakter)", () => {
    expect(verifyCronSecret("short-secret", "short-secret")).toEqual({
      ok: false,
      status: 503,
      reason: "secret_too_short",
    });
  });

  it("menolak (401) bila header kosong atau 'undefined'", () => {
    expect(verifyCronSecret("", VALID_SECRET)).toEqual({
      ok: false,
      status: 401,
      reason: "missing_header",
    });
    expect(verifyCronSecret("undefined", VALID_SECRET)).toEqual({
      ok: false,
      status: 401,
      reason: "missing_header",
    });
  });

  it("menolak (401) bila header salah dengan panjang sama", () => {
    const wrongSameLen = "b".repeat(64);
    expect(verifyCronSecret(wrongSameLen, VALID_SECRET)).toEqual({
      ok: false,
      status: 401,
      reason: "invalid_secret",
    });
  });

  it("menolak (401) bila header salah dengan panjang berbeda", () => {
    expect(verifyCronSecret("a".repeat(32), VALID_SECRET)).toEqual({
      ok: false,
      status: 401,
      reason: "invalid_secret",
    });
  });

  it("menerima (200) hanya bila secret >= 32 karakter dan header cocok persis", () => {
    expect(verifyCronSecret(VALID_SECRET, VALID_SECRET)).toEqual({
      ok: true,
      status: 200,
    });
  });
});

describe("1.3 admin-user-actions pure guard & mocked Admin API", () => {
  const validReq = {
    method: "POST",
    authHeader: "Bearer dummy.jwt.token",
    body: { action: "finalize_anonymization", userId: TARGET_ID },
    jwtClaims: { sub: ADMIN_ID, aal: "aal2" },
  };

  it("menolak metode selain POST (405)", async () => {
    const res = await handleAdminUserAction(
      { ...validReq, method: "GET" },
      makeBaseDeps()
    );
    expect(res.status).toBe(405);
  });

  it("menolak tanpa Bearer JWT (401)", async () => {
    const res = await handleAdminUserAction(
      { ...validReq, authHeader: null },
      makeBaseDeps()
    );
    expect(res.status).toBe(401);
  });

  it("menolak admin dengan sesi AAL1 (403)", async () => {
    const res = await handleAdminUserAction(
      { ...validReq, jwtClaims: { sub: ADMIN_ID, aal: "aal1" } },
      makeBaseDeps()
    );
    expect(res.status).toBe(403);
  });

  it("menolak pemanggil bukan admin (403)", async () => {
    const res = await handleAdminUserAction(
      validReq,
      makeBaseDeps({ isCallerAdmin: vi.fn().mockResolvedValue(false) })
    );
    expect(res.status).toBe(403);
  });

  it("menolak aksi tak dikenal selain finalize_anonymization (400)", async () => {
    const res = await handleAdminUserAction(
      { ...validReq, body: { action: "delete_all_users", userId: TARGET_ID } },
      makeBaseDeps()
    );
    expect(res.status).toBe(400);
  });

  it("menolak target yang sama dengan pemanggil (400)", async () => {
    const res = await handleAdminUserAction(
      { ...validReq, body: { action: "finalize_anonymization", userId: ADMIN_ID } },
      makeBaseDeps()
    );
    expect(res.status).toBe(400);
  });

  it("menolak target ber-role admin (403)", async () => {
    const res = await handleAdminUserAction(
      validReq,
      makeBaseDeps({
        getTargetProfile: vi.fn().mockResolvedValue({
          id: TARGET_ID,
          role: "admin",
          anonymized_at: "2026-12-06T00:00:00Z",
        }),
      })
    );
    expect(res.status).toBe(403);
  });

  it("menolak target yang belum teranonimisasi di public.profiles (400)", async () => {
    const res = await handleAdminUserAction(
      validReq,
      makeBaseDeps({
        getTargetProfile: vi.fn().mockResolvedValue({
          id: TARGET_ID,
          role: "user",
          anonymized_at: null,
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("menolak bila tidak ada permintaan privasi tipe delete in_review/done (400)", async () => {
    const res = await handleAdminUserAction(
      validReq,
      makeBaseDeps({ hasValidDeleteRequest: vi.fn().mockResolvedValue(false) })
    );
    expect(res.status).toBe(400);
  });

  it("idempoten bila email sudah deleted+<uuid>@invalid.local (200 alreadyFinalized)", async () => {
    const deps = makeBaseDeps({
      getAuthUser: vi.fn().mockResolvedValue({
        id: TARGET_ID,
        email: `deleted+${TARGET_ID}@invalid.local`,
      }),
    });
    const res = await handleAdminUserAction(validReq, deps);
    expect(res.status).toBe(200);
    expect(res.body.alreadyFinalized).toBe(true);
    expect(deps.updateAuthUser).not.toHaveBeenCalled();
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it("sukses: ubah email ke deleted+<uuid>@invalid.local, ban, lepas MFA, cabut sesi, audit log, dan TIDAK PERNAH panggil deleteUser", async () => {
    const deps = makeBaseDeps();
    const res = await handleAdminUserAction(validReq, deps);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      alreadyFinalized: false,
      email: `deleted+${TARGET_ID}@invalid.local`,
    });
    expect(deps.deleteMfaFactor).toHaveBeenCalledWith(TARGET_ID, "factor-1");
    expect(deps.updateAuthUser).toHaveBeenCalledWith(
      TARGET_ID,
      expect.objectContaining({
        email: `deleted+${TARGET_ID}@invalid.local`,
        ban_duration: "876000h",
        user_metadata: {},
      })
    );
    expect(deps.revokeUserSessions).toHaveBeenCalledWith(TARGET_ID);
    expect(deps.writeAuditLog).toHaveBeenCalledTimes(1);
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it("CORS membatasi Access-Control-Allow-Origin hanya ke host admin (menolak origin publik & asing)", () => {
    const evilCors = buildRestrictedCorsHeaders("https://evil.com", "https://admin.v-com.id");
    expect(evilCors["Access-Control-Allow-Origin"]).toBe("https://admin.v-com.id");
    expect(evilCors["Access-Control-Allow-Methods"]).toBe("POST, OPTIONS");

    const publicOriginCors = buildRestrictedCorsHeaders("https://v-com.id", "https://admin.v-com.id");
    expect(publicOriginCors["Access-Control-Allow-Origin"]).toBe("https://admin.v-com.id");

    const okCors = buildRestrictedCorsHeaders("https://admin.v-com.id", "https://admin.v-com.id");
    expect(okCors["Access-Control-Allow-Origin"]).toBe("https://admin.v-com.id");
  });
});
