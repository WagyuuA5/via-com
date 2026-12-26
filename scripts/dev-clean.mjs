#!/usr/bin/env node
/**
 * Pembersih artefak build & cache secara aman (`npm run clean`).
 * Menghapus: .next, .next-*, node_modules/.cache, test-results, playwright-report.
 * Menolak berjalan jika ada server dev aktif pada port 3000 kecuali flag `--force`.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const cwd = process.cwd();
const force = process.argv.includes("--force");

function isPortListening(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    const done = (listening) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(listening);
    };
    socket.setTimeout(400);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function getListeningPid(port) {
  try {
    if (process.platform === "win32") {
      const out = execSync("netstat -ano -p tcp", {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      for (const line of out.split(/\r?\n/)) {
        if (!line.includes("LISTENING")) continue;
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5 && parts[1].endsWith(`:${port}`)) return parts[4];
      }
      return null;
    }
    const out = execSync(`lsof -nP -iTCP:${port} -sTCP:LISTEN -t`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out ? out.split(/\r?\n/)[0] : null;
  } catch {
    return null;
  }
}

const devActive = await isPortListening(3000);
if (devActive && !force) {
  const pid = getListeningPid(3000);
  console.error(
    `[clean] Ditolak: server dev masih aktif di port 3000${pid ? ` (PID=${pid})` : ""}. ` +
      `Hentikan server dev terlebih dahulu atau jalankan "npm run clean -- --force".`
  );
  process.exit(1);
}

const targets = new Set([
  ".next",
  path.join("node_modules", ".cache"),
  "test-results",
  "playwright-report",
]);

for (const entry of fs.readdirSync(cwd, { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name.startsWith(".next-")) {
    targets.add(entry.name);
  }
}

let removed = 0;
let failed = 0;

console.log("=== V-com.id Clean ===");
for (const rel of targets) {
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) continue;
  try {
    fs.rmSync(full, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    console.log(`  [DIHAPUS] ${rel}`);
    removed += 1;
  } catch (err) {
    console.error(
      `  [GAGAL]   ${rel} — ${err instanceof Error ? err.message : String(err)}`
    );
    failed += 1;
  }
}

if (removed === 0 && failed === 0) {
  console.log("  Tidak ada artefak yang perlu dihapus (sudah bersih).");
} else {
  console.log(`\nRingkasan: ${removed} dihapus, ${failed} gagal.`);
}

if (failed > 0) {
  process.exit(1);
}
