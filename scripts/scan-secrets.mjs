#!/usr/bin/env node
/**
 * Pemindai rahasia (secret scanner) untuk working tree & berkas terlacak Git.
 * - Tidak pernah mencetak isi rahasia; hanya melaporkan berkas, baris, dan kategori.
 * - Keluar dengan kode 1 bila ditemukan kebocoran rahasia atau SUPABASE_SERVICE_ROLE_KEY di area terlarang.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BINARY_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".pdf",
  ".woff",
  ".woff2",
  ".zip",
  ".gz",
]);

const JWT_RE = /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/g;

const SECRET_PATTERNS = [
  { name: "supabase_secret_key", re: /\bsb_secret_[A-Za-z0-9_-]{12,}\b/ },
  { name: "private_key_block", re: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { name: "resend_api_key", re: /\bre_[A-Za-z0-9]{24,}\b/ },
  { name: "age_secret_key", re: /\bAGE-SECRET-KEY-1[0-9A-Z]{20,}\b/ },
];

function isServiceRoleJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const decoded = Buffer.from(pad, "base64").toString("utf8");
    const payload = JSON.parse(decoded);
    return payload && payload.role === "service_role";
  } catch {
    return false;
  }
}

function getTrackedFiles() {
  const out = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" });
  return out.split("\0").filter(Boolean);
}

const findings = [];
const files = getTrackedFiles();

for (const relPath of files) {
  const ext = path.extname(relPath).toLowerCase();
  if (BINARY_EXTS.has(ext)) continue;

  // Jangan pernah commit file .env nyata (kecuali .env*.example)
  const base = path.basename(relPath);
  if (base.startsWith(".env") && !base.endsWith(".example")) {
    findings.push({ file: relPath, line: 0, rule: "committed_env_file" });
    continue;
  }

  const absPath = path.resolve(process.cwd(), relPath);
  if (!fs.existsSync(absPath)) continue;

  const content = fs.readFileSync(absPath, "utf8");
  const lines = content.split(/\r?\n/);

  const isForbiddenServiceRolePath =
    relPath.startsWith("src/") ||
    relPath.startsWith(".github/workflows/") ||
    relPath === "vercel.json" ||
    relPath === "netlify.toml" ||
    relPath === ".env.example";

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    // 1. Pola rahasia umum (abaikan file pemindai ini sendiri)
    if (relPath !== "scripts/scan-secrets.mjs") {
      for (const pat of SECRET_PATTERNS) {
        if (pat.re.test(line)) {
          findings.push({ file: relPath, line: lineNo, rule: pat.name });
        }
      }
    }

    // 2. JWT dengan claim role=service_role
    const jwts = line.match(JWT_RE);
    if (jwts) {
      for (const tok of jwts) {
        if (isServiceRoleJwt(tok)) {
          findings.push({ file: relPath, line: lineNo, rule: "supabase_service_role_jwt" });
        }
      }
    }

    // 3. SUPABASE_SERVICE_ROLE_KEY di area terlarang (abaikan baris komentar di .env.example)
    if (isForbiddenServiceRolePath && line.includes("SUPABASE_SERVICE_ROLE_KEY")) {
      const isCommentInEnvExample =
        relPath === ".env.example" && line.trim().startsWith("#");
      if (!isCommentInEnvExample) {
        findings.push({
          file: relPath,
          line: lineNo,
          rule: "forbidden_service_role_key_ref",
        });
      }
    }
  });
}

console.log(`=== V-com.id Secret Scan (${files.length} berkas terlacak) ===`);
if (findings.length === 0) {
  console.log("Secret scan OK: 0 temuan rahasia atau berkas .env terlarang.");
  process.exit(0);
}

console.error(`GAGAL: ditemukan ${findings.length} potensi kebocoran rahasia:`);
for (const f of findings) {
  console.error(`  [FAIL] ${f.file}${f.line ? `:${f.line}` : ""} (${f.rule})`);
}
process.exit(1);
