#!/usr/bin/env node
/**
 * Pemindai kesiapan pra-peluncuran (10B-D.5).
 * - Memindai src/ untuk penanda PLACEHOLDER
 * - Memeriksa environment variables produksi wajib (tanpa mencetak nilainya)
 * - Mode LAUNCH_STRICT=1 keluar dengan kode 1 bila masih ada pemblokir
 */
import fs from "node:fs";
import path from "node:path";

const strict = process.env.LAUNCH_STRICT === "1";
const blockers = [];
const warnings = [];

// 1. Pindai penanda PLACEHOLDER di src/
function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walk(full, results);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const srcDir = path.resolve(process.cwd(), "src");
const placeholderHits = [];
for (const file of walk(srcDir)) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (line.includes("PLACEHOLDER")) {
      placeholderHits.push(`${path.relative(process.cwd(), file)}:${idx + 1}`);
    }
  });
}

if (placeholderHits.length > 0) {
  warnings.push(
    `Ditemukan ${placeholderHits.length} penanda PLACEHOLDER di kode fallback (${placeholderHits.slice(0, 5).join(", ")}${placeholderHits.length > 5 ? ", ..." : ""}). Pastikan data nyata diisi di /admin/pengaturan.`
  );
}

// 2. Cek environment variables wajib produksi (tanpa pernah mencetak nilainya)
const allowAdminPath = (process.env.ALLOW_ADMIN_PATH_IN_PRODUCTION ?? "").trim() === "1";
const requiredProdVars = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "WARRANTY_HASH_SALT",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
];

for (const key of requiredProdVars) {
  const val = (process.env[key] ?? "").trim();
  if (!val) {
    blockers.push(`Env wajib belum terisi: ${key}`);
  } else if (key === "WARRANTY_HASH_SALT" && val.length < 32) {
    blockers.push("WARRANTY_HASH_SALT kurang dari 32 karakter");
  } else if (
    key === "NEXT_PUBLIC_SITE_URL" &&
    (val.includes("localhost") || val.includes("127.0.0.1"))
  ) {
    blockers.push("NEXT_PUBLIC_SITE_URL masih mengarah ke localhost");
  }
}

const adminHost = (process.env.ADMIN_HOST ?? "").trim();
const publicHost = (process.env.PUBLIC_HOST ?? "").trim();
if (!adminHost) {
  if (allowAdminPath) {
    warnings.push(
      "Admin di jalur yang sama (ALLOW_ADMIN_PATH_IN_PRODUCTION=1 aktif; tetap terlindungi autentikasi, MFA aal2, RLS, dan requireAdmin)."
    );
  } else {
    blockers.push(
      "Env wajib belum terisi: ADMIN_HOST (atau aktifkan ALLOW_ADMIN_PATH_IN_PRODUCTION=1 untuk mode jalur gratis)"
    );
  }
} else if (!publicHost) {
  blockers.push("Env wajib belum terisi: PUBLIC_HOST (wajib saat ADMIN_HOST aktif)");
}

// 2b. Cek konfigurasi email transaksional (status ada/tidak ada saja, tanpa nilai)
const emailProvider = (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase();
if (emailProvider === "gmail_script") {
  const hasUrl = Boolean((process.env.GMAIL_RELAY_URL ?? "").trim());
  const hasSecret = Boolean((process.env.GMAIL_RELAY_SECRET ?? "").trim());
  if (!hasUrl || !hasSecret) {
    warnings.push(
      `EMAIL_PROVIDER=gmail_script aktif tetapi rahasia relay belum lengkap (GMAIL_RELAY_URL=${hasUrl ? "ada" : "kosong"}, GMAIL_RELAY_SECRET=${hasSecret ? "ada" : "kosong"}).`
    );
  }
}

// 3. Pastikan SUPABASE_SERVICE_ROLE_KEY TIDAK ada di src/
for (const file of walk(srcDir)) {
  const text = fs.readFileSync(file, "utf8");
  if (text.includes("SUPABASE_SERVICE_ROLE_KEY")) {
    blockers.push(`Terlarang: SUPABASE_SERVICE_ROLE_KEY ditemukan di ${path.relative(process.cwd(), file)}`);
  }
}

console.log("=== V-com.id Pre-Launch Check (scripts/check-prelaunch.mjs) ===");
console.log(`Mode ketat (LAUNCH_STRICT=1): ${strict ? "AKTIF" : "NONAKTIF (laporan saja)"}`);
console.log(`Pemblokir (${blockers.length}):`);
for (const b of blockers) console.log(`  [BLOCK] ${b}`);
console.log(`Peringatan (${warnings.length}):`);
for (const w of warnings) console.log(`  [WARN]  ${w}`);
console.log("Selaras dengan docs/PRELAUNCH_CHECKLIST.md.");

if (strict && blockers.length > 0) {
  process.exit(1);
}
