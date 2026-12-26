#!/usr/bin/env node
/**
 * Pemeriksa konsistensi nama variabel lingkungan (`npm run check:env-names`).
 * Gagal bila nama lama yang sudah dihapus (`SUPABASE_DB_URL`) masih muncul di repo.
 */
import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const FORBIDDEN_NAMES = ["SUPABASE_DB_URL"];

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  "out",
  "build",
  "coverage",
  "test-results",
  "playwright-report",
]);

const SKIP_FILES = new Set([
  path.normalize("scripts/check-env-names.mjs"),
  path.normalize("docs/CHANGELOG.md"),
]);

const TEXT_EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".mts",
  ".cts",
  ".json",
  ".md",
  ".yml",
  ".yaml",
  ".sql",
  ".sh",
  ".example",
  ".env",
]);

const hits = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.normalize(path.relative(cwd, full));
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".next-")) continue;
      if (rel === path.normalize("docs/pr")) continue;
      walk(full);
      continue;
    }
    if (SKIP_FILES.has(rel)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const isEnvFile = entry.name.startsWith(".env");
    if (!TEXT_EXTS.has(ext) && !isEnvFile) continue;

    let content;
    try {
      content = fs.readFileSync(full, "utf8");
    } catch {
      continue;
    }
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const forbidden of FORBIDDEN_NAMES) {
        if (line.includes(forbidden)) {
          hits.push({ file: rel, line: idx + 1, name: forbidden });
        }
      }
    });
  }
}

walk(cwd);

console.log("=== V-com.id Env Names Check ===");
if (hits.length > 0) {
  console.error(
    `[FAIL] Ditemukan ${hits.length} kemunculan nama env lama (gunakan DATABASE_URL):`
  );
  for (const h of hits) {
    console.error(`  - ${h.file}:${h.line} (${h.name})`);
  }
  process.exit(1);
}

console.log("[PASS] 0 kemunculan SUPABASE_DB_URL — seluruh konfigurasi uji konsisten memakai DATABASE_URL.");
