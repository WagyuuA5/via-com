#!/usr/bin/env node
/**
 * Pagar Biaya Otomatis (Fase 12 Bagian 3.3):
 * Memastikan tidak ada dependensi atau variabel lingkungan layanan berbayar
 * yang masuk tanpa persetujuan sadar pada daftar izin (allowlist).
 *
 * Cara menambah item secara sadar:
 * 1. Diskusikan & pastikan layanan gratis tanpa kartu kredit (atau disetujui pemilik).
 * 2. Tambahkan nama paket ke ALLOWED_DEPENDENCIES / ALLOWED_DEV_DEPENDENCIES atau
 *    nama variabel ke ALLOWED_ENV_VARS beserta komentar alasan.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ALLOWED_DEPENDENCIES = new Set([
  "@hookform/resolvers",
  "@radix-ui/react-accordion",
  "@radix-ui/react-dialog",
  "@radix-ui/react-label",
  "@radix-ui/react-select",
  "@radix-ui/react-separator",
  "@radix-ui/react-slot",
  "@supabase/ssr",
  "@supabase/supabase-js",
  "class-variance-authority",
  "clsx",
  "leaflet",
  "lucide-react",
  "next",
  "next-intl",
  "next-themes",
  "react",
  "react-dom",
  "react-hook-form",
  "react-markdown",
  "rehype-sanitize",
  "remark-gfm",
  "tailwind-merge",
  "zod",
]);

export const ALLOWED_DEV_DEPENDENCIES = new Set([
  "@axe-core/playwright",
  "@eslint/eslintrc",
  "@playwright/test",
  "@tailwindcss/postcss",
  "@types/leaflet",
  "@types/node",
  "@types/react",
  "@types/react-dom",
  "eslint",
  "eslint-config-next",
  "eslint-config-prettier",
  "pg",
  "prettier",
  "prettier-plugin-tailwindcss",
  "tailwindcss",
  "tw-animate-css",
  "typescript",
  "vitest",
]);

export const ALLOWED_ENV_VARS = new Set([
  // Inti aplikasi & host (gratis)
  "NEXT_PUBLIC_APP_NAME",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SITE_URL",
  "PUBLIC_HOST",
  "ADMIN_HOST",
  "ALLOW_ADMIN_PATH_IN_PRODUCTION",
  "NEXT_PUBLIC_WHATSAPP_NUMBER",
  // Supabase Free
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  // Keamanan & Anti-bot gratis (Cloudflare Turnstile)
  "WARRANTY_HASH_SALT",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  // Email transaksional (mode gratis gmail_script / log / opsional resend saat punya domain)
  "EMAIL_PROVIDER",
  "GMAIL_RELAY_URL",
  "GMAIL_RELAY_SECRET",
  "EMAIL_CRON_SECRET",
  "EMAIL_FROM",
  "RESEND_API_KEY",
  "ADMIN_URL",
  "SITE_URL",
  // Pengujian & lokal
  "DATABASE_URL",
  "NEXT_DIST_DIR",
  "E2E_USER_EMAIL",
  "E2E_USER_PASSWORD",
  "E2E_ADMIN_EMAIL",
  "E2E_ADMIN_PASSWORD",
  "E2E_ADMIN_TOTP_SECRET",
  "E2E_READ_ONLY",
  "E2E_ALLOW_WRITES",
  "E2E_TWO_HOST",
  "E2E_PORT",
  "PLAYWRIGHT_CHANNEL",
]);

// Pola eksplisit layanan berbayar yang selalu ditolak jika tidak ada di allowlist
const PAID_SERVICE_PATTERNS = [
  /stripe/i,
  /midtrans/i,
  /xendit/i,
  /sentry/i,
  /datadog/i,
  /newrelic/i,
  /posthog/i,
  /mixpanel/i,
  /amplitude/i,
  /algolia/i,
  /twilio/i,
  /sendgrid/i,
  /mailgun/i,
  /mapbox/i,
  /google[-_]?maps[-_]?api/i,
  /cloudinary/i,
];

export function parseEnvExampleKeys(content) {
  const keys = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (/^[A-Z0-9_]+$/.test(key)) {
      keys.push(key);
    }
  }
  return keys;
}

export function auditFreeStack({
  dependencies = {},
  devDependencies = {},
  envVars = [],
  allowedDeps = ALLOWED_DEPENDENCIES,
  allowedDevDeps = ALLOWED_DEV_DEPENDENCIES,
  allowedEnvVars = ALLOWED_ENV_VARS,
}) {
  const violations = [];

  for (const pkg of Object.keys(dependencies)) {
    if (!allowedDeps.has(pkg)) {
      const paidHint = PAID_SERVICE_PATTERNS.some((re) => re.test(pkg))
        ? " (terdeteksi pola layanan berbayar)"
        : "";
      violations.push(
        `dependencies["${pkg}"] tidak ada di daftar izin gratis${paidHint}.`
      );
    }
  }

  for (const pkg of Object.keys(devDependencies)) {
    if (!allowedDevDeps.has(pkg)) {
      const paidHint = PAID_SERVICE_PATTERNS.some((re) => re.test(pkg))
        ? " (terdeteksi pola layanan berbayar)"
        : "";
      violations.push(
        `devDependencies["${pkg}"] tidak ada di daftar izin gratis${paidHint}.`
      );
    }
  }

  for (const key of envVars) {
    if (!allowedEnvVars.has(key)) {
      const paidHint = PAID_SERVICE_PATTERNS.some((re) => re.test(key))
        ? " (terdeteksi pola layanan berbayar)"
        : "";
      violations.push(
        `env "${key}" tidak ada di daftar izin gratis${paidHint}.`
      );
    }
  }

  return {
    ok: violations.length === 0,
    checkedDeps: Object.keys(dependencies).length,
    checkedDevDeps: Object.keys(devDependencies).length,
    checkedEnvVars: envVars.length,
    violations,
  };
}

function main() {
  const rootDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    ".."
  );
  const pkgPath = path.join(rootDir, "package.json");
  const envPath = path.join(rootDir, ".env.example");

  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const envKeys = fs.existsSync(envPath)
    ? parseEnvExampleKeys(fs.readFileSync(envPath, "utf8"))
    : [];

  const result = auditFreeStack({
    dependencies: pkg.dependencies ?? {},
    devDependencies: pkg.devDependencies ?? {},
    envVars: envKeys,
  });

  console.log("=== V-com.id Free Stack Cost Guard ===");
  console.log(
    `Diperiksa: ${result.checkedDeps} dependencies, ${result.checkedDevDeps} devDependencies, ${result.checkedEnvVars} env (.env.example)`
  );

  if (!result.ok) {
    console.error("\n[FAIL] Ditemukan item di luar daftar izin gratis:");
    for (const v of result.violations) {
      console.error(`  - ${v}`);
    }
    console.error(
      "\nJika item ini benar-benar gratis atau telah disetujui pemilik, tambahkan secara eksplisit ke scripts/check-free-stack.mjs."
    );
    process.exit(1);
  }

  console.log(
    "[PASS] 0 dependensi/variabel layanan berbayar di luar daftar izin."
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url))
) {
  main();
}
