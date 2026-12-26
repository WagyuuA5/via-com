#!/usr/bin/env node
/**
 * Pelari tes RLS/RPC nyata untuk supabase/tests/rls/*.sql.
 *
 * Pengaman wajib (selaras dengan playwright.config.ts):
 * - Hanya berjalan jika E2E_ALLOW_WRITES=1
 * - DATABASE_URL (dari env atau .env.test.local) WAJIB merujuk ke proyek di allowlist
 *   (default: xxygmrowmxiutzynbojl, 127.0.0.1, localhost)
 * - Setiap skrip dieksekusi penuh dan di-rollback oleh RAISE EXCEPTION 'RLS_TEST_RESULT:...'
 * - Mem-parsing setiap kunci PASS/FAIL per baris dan keluar dengan kode non-nol bila ada FAIL
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

function loadEnvFile(filename, override = false) {
  const filePath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && (override || !(key in process.env))) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(".env.test.local", true);

if (process.env.E2E_ALLOW_WRITES !== "1") {
  console.error(
    "[DB TEST SAFETY GUARD] Ditolak: set E2E_ALLOW_WRITES=1 di .env.test.local atau environment sebelum menjalankan tes database."
  );
  process.exit(1);
}

const dbUrl = (process.env.DATABASE_URL ?? "").trim();
if (!dbUrl) {
  console.error(
    "[DB TEST] DATABASE_URL belum diisi. Salin .env.test.example -> .env.test.local dan isi string koneksi pooler Supabase uji (xxygmrowmxiutzynbojl) atau Postgres lokal."
  );
  process.exit(1);
}

const allowedRefs = (
  process.env.E2E_ALLOWED_DB_REFS ?? "xxygmrowmxiutzynbojl,127.0.0.1,localhost"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (!allowedRefs.some((ref) => dbUrl.includes(ref))) {
  console.error(
    `[DB TEST SAFETY GUARD] Ditolak: DATABASE_URL tidak cocok dengan allowlist (${allowedRefs.join(", ")}). Jangan jalankan tes ke database produksi!`
  );
  process.exit(1);
}

const rlsDir = path.resolve(process.cwd(), "supabase/tests/rls");
const files = fs
  .readdirSync(rlsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const client = new Client({
  connectionString: dbUrl,
  ssl:
    dbUrl.includes("127.0.0.1") || dbUrl.includes("localhost")
      ? false
      : { rejectUnauthorized: false },
});

let totalPass = 0;
let totalFail = 0;
let scriptErrors = 0;

try {
  await client.connect();
  console.log(`=== Menjalankan ${files.length} skrip tes RLS/RPC ===`);

  for (const file of files) {
    const sql = fs.readFileSync(path.join(rlsDir, file), "utf8");
    let rawMessage = "";
    try {
      await client.query(sql);
      console.error(`[ERROR] ${file}: skrip selesai tanpa RAISE EXCEPTION 'RLS_TEST_RESULT:...' (tidak rollback-safe!)`);
      scriptErrors += 1;
      continue;
    } catch (err) {
      rawMessage = err instanceof Error ? err.message : String(err);
    }

    const marker = "RLS_TEST_RESULT:";
    const idx = rawMessage.indexOf(marker);
    if (idx === -1) {
      console.error(`[ERROR] ${file}: ${rawMessage}`);
      scriptErrors += 1;
      continue;
    }

    const jsonText = rawMessage.slice(idx + marker.length).trim();
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      console.error(`[ERROR] ${file}: gagal parse JSON hasil (${jsonText.slice(0, 120)})`);
      scriptErrors += 1;
      continue;
    }

    const entries = Object.entries(parsed).sort(([a], [b]) => a.localeCompare(b));
    let filePass = 0;
    let fileFail = 0;
    console.log(`\n--- ${file} (${entries.length} kasus) ---`);
    for (const [key, val] of entries) {
      const ok = val === "PASS";
      if (ok) {
        filePass += 1;
        totalPass += 1;
      } else {
        fileFail += 1;
        totalFail += 1;
      }
      console.log(`  [${ok ? "PASS" : "FAIL"}] ${key}${ok ? "" : ` -> ${val}`}`);
    }
    console.log(`Ringkasan ${file}: ${filePass}/${entries.length} PASS, ${fileFail} FAIL`);
  }
} finally {
  await client.end().catch(() => {});
}

console.log(`\n=== TOTAL RLS SUITE: ${totalPass} PASS, ${totalFail} FAIL, ${scriptErrors} ERROR ===`);
if (totalFail > 0 || scriptErrors > 0) {
  process.exit(1);
}
