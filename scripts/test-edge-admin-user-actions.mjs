#!/usr/bin/env node
/**
 * Skrip uji langsung Edge Function `admin-user-actions` terhadap proyek uji (v-com-id).
 * Pagar wajib: E2E_ALLOW_WRITES=1 dan NEXT_PUBLIC_SUPABASE_URL dalam allowlist.
 * Membutuhkan .env.test.local berisi E2E_ADMIN_JWT_AAL2 & E2E_TEST_TARGET_USER_ID.
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filename) {
  const filePath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env.test.local");

if (process.env.E2E_ALLOW_WRITES !== "1") {
  console.error("[EDGE TEST GUARD] Ditolak: set E2E_ALLOW_WRITES=1 sebelum menjalankan skrip ini.");
  process.exit(1);
}

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
const allowlist = (
  process.env.E2E_ALLOWED_SUPABASE_URLS ??
  "https://xxygmrowmxiutzynbojl.supabase.co,http://127.0.0.1:54321"
)
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""));

if (!allowlist.includes(supabaseUrl)) {
  console.error(`[EDGE TEST GUARD] Ditolak: ${supabaseUrl} tidak ada di allowlist.`);
  process.exit(1);
}

const jwt = (process.env.E2E_ADMIN_JWT_AAL2 ?? "").trim();
const targetUserId = (process.env.E2E_TEST_TARGET_USER_ID ?? "").trim();

if (!jwt || !targetUserId) {
  console.error(
    "[EDGE TEST] PENDING: isi E2E_ADMIN_JWT_AAL2 dan E2E_TEST_TARGET_USER_ID (akun uji yang sudah dianonimisasi) di .env.test.local."
  );
  process.exit(1);
}

const url = `${supabaseUrl}/functions/v1/admin-user-actions`;
const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${jwt}`,
    apikey: anonKey,
  },
  body: JSON.stringify({
    action: "finalize_anonymization",
    userId: targetUserId,
  }),
});

const body = await res.json().catch(() => ({}));
console.log(`HTTP ${res.status}:`, JSON.stringify(body));
if (!res.ok) process.exit(1);
