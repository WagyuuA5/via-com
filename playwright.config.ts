import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filename: string, override = false) {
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

// Muat .env.local terlebih dahulu lalu timpa dengan .env.test.local jika ada
loadEnvFile(".env.local", false);
loadEnvFile(".env.test.local", true);

// Safety guard: cegah Playwright menulis ke database produksi secara tidak sengaja
const DEFAULT_TEST_SUPABASE_ALLOWLIST = [
  "https://xxygmrowmxiutzynbojl.supabase.co",
  "http://127.0.0.1:54321",
  "http://localhost:54321",
];

const allowlist = (
  process.env.E2E_ALLOWED_SUPABASE_URLS ?? DEFAULT_TEST_SUPABASE_ALLOWLIST.join(",")
)
  .split(",")
  .map((u) => u.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const targetSupabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

const isReadOnlyMode = process.env.E2E_READ_ONLY === "1";

if (!isReadOnlyMode && process.env.E2E_ALLOW_WRITES !== "1") {
  throw new Error(
    "[PLAYWRIGHT SAFETY GUARD] Ditolak: set E2E_ALLOW_WRITES=1 (untuk suite dengan tulis/akun uji) " +
      "atau E2E_READ_ONLY=1 (hanya untuk suite baca publik/a11y) sebelum menjalankan Playwright."
  );
}

if (targetSupabaseUrl && !allowlist.includes(targetSupabaseUrl)) {
  throw new Error(
    `[PLAYWRIGHT SAFETY GUARD] Ditolak: NEXT_PUBLIC_SUPABASE_URL (${targetSupabaseUrl}) ` +
      `tidak ada di daftar izin uji (${allowlist.join(", ")}). Jangan jalankan E2E ke database produksi!`
  );
}

const isTwoHost = process.env.E2E_TWO_HOST === "1";
const rawBaseUrl = process.env.BASE_URL ?? process.env.E2E_BASE_URL ?? "";

function resolvePort(): number {
  if (process.env.E2E_PORT && /^\d+$/.test(process.env.E2E_PORT.trim())) {
    return Number(process.env.E2E_PORT.trim());
  }
  if (rawBaseUrl) {
    try {
      const parsed = new URL(rawBaseUrl);
      if (parsed.port) return Number(parsed.port);
    } catch {
      // Abaikan URL tidak valid
    }
  }
  return isTwoHost ? 3006 : 3005;
}

const e2ePort = resolvePort();
const baseURL = rawBaseUrl || `http://localhost:${e2ePort}`;
const isLocalBase =
  baseURL.startsWith("http://localhost:") ||
  baseURL.startsWith("http://127.0.0.1:");

// Jika mode tulis (E2E_ALLOW_WRITES=1), tolak BASE_URL di luar localhost/127.0.0.1
if (!isReadOnlyMode && !isLocalBase) {
  throw new Error(
    `[PLAYWRIGHT SAFETY GUARD] Ditolak: mode tulis (E2E_ALLOW_WRITES=1) tidak boleh diarahkan ke URL non-lokal (${baseURL}). Gunakan E2E_READ_ONLY=1 untuk verifikasi deploy.`
  );
}

// Ekspos port & URL ke worker test (mis. admin-host.spec.ts)
process.env.E2E_PORT = String(e2ePort);
if (isTwoHost) {
  process.env.PUBLIC_BASE_URL =
    process.env.PUBLIC_BASE_URL || `http://localhost:${e2ePort}`;
  process.env.ADMIN_BASE_URL =
    process.env.ADMIN_BASE_URL || `http://admin.localhost:${e2ePort}`;
}

const configuredDistDir = (process.env.NEXT_DIST_DIR ?? "").trim();
const e2eDistDir =
  configuredDistDir && configuredDistDir !== ".next"
    ? configuredDistDir
    : isTwoHost
      ? ".next-e2e-host"
      : ".next-e2e";

const useManagedWebServer =
  isLocalBase && process.env.E2E_EXTERNAL_SERVER !== "1";

const webServerEnv: Record<string, string> = {};
for (const [k, v] of Object.entries(process.env)) {
  if (typeof v === "string") webServerEnv[k] = v;
}
webServerEnv.NEXT_DIST_DIR = e2eDistDir;
webServerEnv.E2E_PORT = String(e2ePort);
webServerEnv.NEXT_PUBLIC_SITE_URL =
  webServerEnv.NEXT_PUBLIC_SITE_URL || `http://localhost:${e2ePort}`;
if (isTwoHost) {
  webServerEnv.PUBLIC_HOST = `localhost:${e2ePort}`;
  webServerEnv.ADMIN_HOST = `admin.localhost:${e2ePort}`;
} else {
  webServerEnv.PUBLIC_HOST = "";
  webServerEnv.ADMIN_HOST = "";
}

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "id-ID",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  ...(useManagedWebServer
    ? {
        webServer: {
          command: "node scripts/playwright-webserver.mjs",
          port: e2ePort,
          reuseExistingServer: false,
          timeout: 240_000,
          stdout: "pipe",
          stderr: "pipe",
          env: webServerEnv,
        },
      }
    : {}),
});
