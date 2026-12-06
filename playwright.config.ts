import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

// Muat .env.test.local jika ada (tanpa menambahkan dependency dotenv)
const envTestPath = path.resolve(process.cwd(), ".env.test.local");
if (fs.existsSync(envTestPath)) {
  const lines = fs.readFileSync(envTestPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3005";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
});
