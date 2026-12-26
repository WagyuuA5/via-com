/**
 * Modul penjaga murni (pure TypeScript) untuk Supabase Edge Functions:
 * - `verifyCronSecret`: fail-closed bila EMAIL_CRON_SECRET kosong atau < 32 karakter
 * - `buildRestrictedCorsHeaders`: pembatasan CORS hanya ke domain situs
 * - `handleAdminUserAction`: logika penuh admin-user-actions yang dapat diuji unit dengan mock Admin API
 */

export const MIN_CRON_SECRET_LENGTH = 32;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export interface CronGuardResult {
  ok: boolean;
  status: 200 | 401 | 503;
  reason?:
    | "secret_not_configured"
    | "secret_too_short"
    | "missing_header"
    | "invalid_secret";
}

/**
 * Penjaga fail-closed untuk Edge Function send-emails.
 * - Jika secret tidak diset / kosong -> 503 (tolak SEMUA permintaan termasuk header kosong/"undefined")
 * - Jika secret < 32 karakter -> 503 (tolak SEMUA permintaan)
 * - Perbandingan konstan-waktu HANYA dijalankan jika secret sah (>= 32 karakter)
 */
export function verifyCronSecret(
  providedHeader: string | null | undefined,
  configuredSecret: string | null | undefined
): CronGuardResult {
  const expected = (configuredSecret ?? "").trim();
  if (!expected) {
    return { ok: false, status: 503, reason: "secret_not_configured" };
  }
  if (expected.length < MIN_CRON_SECRET_LENGTH) {
    return { ok: false, status: 503, reason: "secret_too_short" };
  }

  const provided = (providedHeader ?? "").trim();
  if (!provided || provided === "undefined" || provided === "null") {
    return { ok: false, status: 401, reason: "missing_header" };
  }

  if (!constantTimeEqual(provided, expected)) {
    return { ok: false, status: 401, reason: "invalid_secret" };
  }

  return { ok: true, status: 200 };
}

export function buildRestrictedCorsHeaders(
  origin: string | null | undefined,
  adminUrl: string | null | undefined
): Record<string, string> {
  // CORS admin-user-actions hanya mengizinkan host admin (ADMIN_URL), BUKAN host publik
  const allowed = (adminUrl ?? "https://admin.v-com.id").trim().replace(/\/+$/, "");
  const cleanOrigin = (origin ?? "").trim().replace(/\/+$/, "");
  const allowOrigin =
    cleanOrigin &&
    (cleanOrigin === allowed ||
      cleanOrigin === "http://admin.localhost:3000" ||
      cleanOrigin === "http://admin.localhost:3005")
      ? cleanOrigin
      : allowed;

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, content-type, apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export interface AdminUserActionDeps {
  getCallerUser(jwt: string): Promise<{ id: string } | null>;
  isCallerAdmin(jwt: string): Promise<boolean>;
  getTargetProfile(
    userId: string
  ): Promise<{ id: string; role: string; anonymized_at: string | null } | null>;
  hasValidDeleteRequest(userId: string): Promise<boolean>;
  getAuthUser(userId: string): Promise<{ id: string; email?: string | null } | null>;
  listMfaFactors(userId: string): Promise<Array<{ id: string }>>;
  deleteMfaFactor(userId: string, factorId: string): Promise<void>;
  updateAuthUser(
    userId: string,
    payload: {
      email: string;
      email_confirm: boolean;
      password: string;
      user_metadata: Record<string, never>;
      app_metadata: { anonymized: boolean };
      ban_duration: string;
    }
  ): Promise<{ error?: string }>;
  revokeUserSessions(userId: string): Promise<void>;
  deleteUser?: (userId: string) => Promise<void>; // DILARANG dipanggil! Hanya untuk verifikasi mock di tes.
  writeAuditLog(entry: {
    actor_id: string;
    action: string;
    entity_type: string;
    entity_id: string;
    summary: string;
    before_state: Record<string, unknown>;
    after_state: Record<string, unknown>;
  }): Promise<void>;
  generateRandomPassword(): string;
}

export interface AdminUserActionRequest {
  method: string;
  authHeader: string | null;
  body: { action?: unknown; userId?: unknown } | null;
  jwtClaims?: Record<string, unknown> | null;
}

export interface AdminUserActionResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function handleAdminUserAction(
  req: AdminUserActionRequest,
  deps: AdminUserActionDeps
): Promise<AdminUserActionResponse> {
  if (req.method !== "POST") {
    return { status: 405, body: { error: "Method Not Allowed" } };
  }

  const rawAuth = req.authHeader ?? "";
  const jwt = rawAuth.toLowerCase().startsWith("bearer ")
    ? rawAuth.slice(7).trim()
    : "";
  if (!jwt) {
    return { status: 401, body: { error: "Unauthorized" } };
  }

  const claims = req.jwtClaims !== undefined ? req.jwtClaims : decodeJwtPayload(jwt);
  if (!claims || claims.aal !== "aal2") {
    return {
      status: 403,
      body: { error: "Forbidden: sesi admin wajib MFA (aal2)" },
    };
  }

  const caller = await deps.getCallerUser(jwt);
  if (!caller) {
    return { status: 401, body: { error: "Invalid JWT" } };
  }

  const isAdmin = await deps.isCallerAdmin(jwt);
  if (!isAdmin) {
    return {
      status: 403,
      body: { error: "Forbidden: bukan admin terverifikasi" },
    };
  }

  if (!req.body || req.body.action !== "finalize_anonymization") {
    return { status: 400, body: { error: "Aksi tidak didukung" } };
  }

  const targetUserId =
    typeof req.body.userId === "string" ? req.body.userId.trim() : "";
  if (!UUID_RE.test(targetUserId)) {
    return { status: 400, body: { error: "userId tidak valid" } };
  }

  if (targetUserId === caller.id) {
    return {
      status: 400,
      body: { error: "Admin tidak dapat memfinalisasi akun sendiri" },
    };
  }

  const profile = await deps.getTargetProfile(targetUserId);
  if (!profile) {
    return { status: 404, body: { error: "Profil target tidak ditemukan" } };
  }

  if (profile.role === "admin") {
    return {
      status: 403,
      body: { error: "Forbidden: akun admin tidak dapat dijadikan target" },
    };
  }

  if (!profile.anonymized_at) {
    return {
      status: 400,
      body: { error: "Data publik pengguna belum dianonimisasi terlebih dahulu" },
    };
  }

  const hasReq = await deps.hasValidDeleteRequest(targetUserId);
  if (!hasReq) {
    return {
      status: 400,
      body: { error: "Tidak ada permintaan penghapusan (in_review/done) yang sah" },
    };
  }

  const authUser = await deps.getAuthUser(targetUserId);
  if (!authUser) {
    return { status: 404, body: { error: "Akun auth tidak ditemukan" } };
  }

  const anonymizedEmail = `deleted+${targetUserId}@invalid.local`;
  if (authUser.email === anonymizedEmail) {
    return {
      status: 200,
      body: { ok: true, alreadyFinalized: true, email: anonymizedEmail },
    };
  }

  const factors = await deps.listMfaFactors(targetUserId);
  for (const f of factors) {
    await deps.deleteMfaFactor(targetUserId, f.id);
  }

  const upd = await deps.updateAuthUser(targetUserId, {
    email: anonymizedEmail,
    email_confirm: true,
    password: deps.generateRandomPassword(),
    user_metadata: {},
    app_metadata: { anonymized: true },
    ban_duration: "876000h",
  });

  if (upd.error) {
    return {
      status: 500,
      body: { error: "Gagal memperbarui akun auth target" },
    };
  }

  await deps.revokeUserSessions(targetUserId);

  await deps.writeAuditLog({
    actor_id: caller.id,
    action: "privacy.finalize_auth_anonymization",
    entity_type: "auth.users",
    entity_id: targetUserId,
    summary: `Menuntaskan anonimisasi akun auth ${targetUserId} (${anonymizedEmail})`,
    before_state: { email_redacted: true },
    after_state: { email: anonymizedEmail, banned: true },
  });

  return {
    status: 200,
    body: { ok: true, alreadyFinalized: false, email: anonymizedEmail },
  };
}
