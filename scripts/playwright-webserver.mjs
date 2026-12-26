#!/usr/bin/env node
/**
 * Pengelola webServer Playwright terisolasi (lintas-platform, aman di Windows):
 * 1. Memastikan port target benar-benar bebas sebelum memulai (reuseExistingServer: false)
 * 2. Menjalankan `next build` pada NEXT_DIST_DIR terpisah (mis. .next-e2e / .next-e2e-host)
 * 3. Menjalankan `next start -p <port>` dan mematikan seluruh pohon proses anak saat selesai/gagal
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const port = Number(process.env.E2E_PORT || "3005");
const distDir = (process.env.NEXT_DIST_DIR || ".next-e2e").trim();
const isWin = process.platform === "win32";

if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error(`[playwright-webserver] E2E_PORT tidak valid: ${process.env.E2E_PORT}`);
  process.exit(1);
}

if (distDir === ".next") {
  console.error(
    "[playwright-webserver] Ditolak: NEXT_DIST_DIR untuk E2E tidak boleh '.next' agar tidak merusak server dev."
  );
  process.exit(1);
}

function checkPortFree(targetPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(targetPort, "127.0.0.1");
  });
}

const isFree = await checkPortFree(port);
if (!isFree) {
  console.error(
    `[playwright-webserver] Port ${port} sudah terpakai. Hentikan proses lama pada port ${port} atau pilih E2E_PORT lain.`
  );
  process.exit(1);
}

const env = {
  ...process.env,
  NEXT_DIST_DIR: distDir,
};
// Pastikan next build / next start produksi memiliki garam minimum pada lingkungan E2E lokal
if (!env.WARRANTY_HASH_SALT || env.WARRANTY_HASH_SALT.trim().length < 32) {
  env.WARRANTY_HASH_SALT = "e2e-local-dummy-salt-at-least-32-characters-long";
}

const binDir = path.resolve(process.cwd(), "node_modules", ".bin");
const pathKey =
  Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
env[pathKey] = env[pathKey]
  ? `${binDir}${path.delimiter}${env[pathKey]}`
  : binDir;

const tsconfigPath = path.resolve(process.cwd(), "tsconfig.json");
const originalTsconfig = fs.existsSync(tsconfigPath)
  ? fs.readFileSync(tsconfigPath, "utf8")
  : null;

function restoreTsconfigIfMutated() {
  if (originalTsconfig === null) return;
  try {
    if (fs.readFileSync(tsconfigPath, "utf8") !== originalTsconfig) {
      fs.writeFileSync(tsconfigPath, originalTsconfig, "utf8");
    }
  } catch {
    // Abaikan
  }
}

let activeChild = null;
let cleaningUp = false;

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (isWin) {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
    }
  } catch {
    // Proses sudah berakhir
  }
}

function shutdown(exitCode = 0) {
  if (cleaningUp) return;
  cleaningUp = true;
  killTree(activeChild);
  restoreTsconfigIfMutated();
  process.exit(exitCode);
}

for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sig, () => shutdown(0));
}
process.on("exit", () => {
  killTree(activeChild);
  restoreTsconfigIfMutated();
});

// Tutup juga jika parent Playwright memutus stdin/IPC
process.stdin.resume();
process.stdin.on("end", () => shutdown(0));
process.stdin.on("close", () => shutdown(0));

const nextBin = path.resolve(
  process.cwd(),
  "node_modules",
  "next",
  "dist",
  "bin",
  "next"
);

function runNext(args) {
  return spawn(process.execPath, [nextBin, ...args], {
    stdio: "inherit",
    env,
    detached: !isWin,
  });
}

if (process.env.E2E_SKIP_BUILD !== "1") {
  console.log(`[playwright-webserver] Membangun ke ${distDir}...`);
  const buildChild = runNext(["build"]);
  activeChild = buildChild;
  const buildCode = await new Promise((resolve) => {
    buildChild.on("exit", (code) => resolve(code ?? 1));
    buildChild.on("error", () => resolve(1));
  });
  activeChild = null;
  if (buildCode !== 0) {
    console.error(`[playwright-webserver] next build gagal (kode ${buildCode}).`);
    process.exit(buildCode);
  }
}

console.log(
  `[playwright-webserver] Menjalankan next start pada port ${port} (distDir=${distDir})...`
);
const startChild = runNext(["start", "-p", String(port)]);
activeChild = startChild;

startChild.on("exit", (code) => {
  activeChild = null;
  process.exit(code ?? 0);
});

startChild.on("error", (err) => {
  console.error(`[playwright-webserver] Gagal memulai next start: ${err.message}`);
  shutdown(1);
});
