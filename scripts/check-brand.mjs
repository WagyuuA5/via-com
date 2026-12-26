#!/usr/bin/env node
/**
 * Pemeriksaan otomatis Rebrand Fase 14:
 * Memastikan 0 sisa teks tampil "V-com", "Vcom", atau "PT V-com Solusi Teknologi"
 * di seluruh berkas sumber UI, pesan i18n, email, dan metadata.
 * Pengecualian sah: domain/URL (v-com.id), nama proyek (v-com-id), dan identifier teknis (vcom-*, vcom_*).
 */
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["src", "supabase/functions/send-emails", "docs/email"];
const EXTS = new Set([".ts", ".tsx", ".json", ".html", ".gs"]);
const SKIP_DIRS = new Set(["__tests__", "node_modules", ".next"]);

// Pola terlarang pada teks tampil (case-sensitive / word-boundary, bukan v-com.id atau v-com-id)
const FORBIDDEN_PATTERNS = [
  /PT\s+V-com(?:\s+Solusi\s+Teknologi)?/g,
  /\bV-com\b(?!\.id\b|-id\b)/g,
  /\bVcom\b/g,
  /\bVia\s+Computer\b/g,
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXTS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const findings = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      // Abaikan komentar file-header atau referensi domain/identifier murni
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
      for (const re of FORBIDDEN_PATTERNS) {
        re.lastIndex = 0;
        const m = re.exec(line);
        if (m) {
          findings.push(`${file}:${idx + 1} -> "${m[0]}"`);
        }
      }
    });
  }
}

console.log("=== Via Computama Rebrand Audit (check:brand) ===");
if (findings.length > 0) {
  console.error(`[FAIL] Ditemukan ${findings.length} sisa nama merek lama:`);
  for (const f of findings.slice(0, 40)) {
    console.error(`  - ${f}`);
  }
  if (findings.length > 40) {
    console.error(`  ... dan ${findings.length - 40} temuan lainnya.`);
  }
  process.exit(1);
}

console.log("[PASS] 0 sisa teks tampil 'Via Computer', 'V-com', 'Vcom', atau 'PT V-com Solusi Teknologi'.");
