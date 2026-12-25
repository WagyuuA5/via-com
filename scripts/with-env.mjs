#!/usr/bin/env node
/**
 * Pembungkus lintas-platform untuk menjalankan perintah dengan variabel lingkungan khusus
 * tanpa dependensi pihak ketiga (pengganti cross-env).
 *
 * Penggunaan:
 *   node scripts/with-env.mjs KEY=VAL [KEY2?=VAL2 ...] -- <command> [args...]
 *
 * Sintaks:
 *   KEY=VAL   Selalu menimpa process.env[KEY] = VAL
 *   KEY?=VAL  Hanya mengatur jika process.env[KEY] belum terisi (dan di Netlify/Vercel, NEXT_DIST_DIR tetap ".next")
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rawArgs = process.argv.slice(2);
const sepIdx = rawArgs.indexOf("--");

if (sepIdx === -1 || sepIdx === rawArgs.length - 1) {
  console.error(
    "Penggunaan: node scripts/with-env.mjs KEY=VAL [KEY2?=VAL2 ...] -- <command> [args...]"
  );
  process.exit(1);
}

const envPairs = rawArgs.slice(0, sepIdx);
const [cmd, ...cmdArgs] = rawArgs.slice(sepIdx + 1);

const env = { ...process.env };
const binDir = path.resolve(process.cwd(), "node_modules", ".bin");
const pathKey =
  Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
env[pathKey] = env[pathKey]
  ? `${binDir}${path.delimiter}${env[pathKey]}`
  : binDir;

for (const pair of envPairs) {
  const optIdx = pair.indexOf("?=");
  if (optIdx !== -1) {
    const key = pair.slice(0, optIdx).trim();
    const val = pair.slice(optIdx + 2);
    if (!key) continue;
    // Pada build Netlify/Vercel resmi, biarkan distDir bawaan ".next" bila tidak diatur eksplisit
    if (
      key === "NEXT_DIST_DIR" &&
      (env.NETLIFY === "true" || env.VERCEL === "1") &&
      !env[key]
    ) {
      continue;
    }
    if (!env[key] || !String(env[key]).trim()) {
      env[key] = val;
    }
    continue;
  }

  const eqIdx = pair.indexOf("=");
  if (eqIdx === -1) {
    console.error(`[with-env] Argumen env tidak valid: ${pair}`);
    process.exit(1);
  }
  const key = pair.slice(0, eqIdx).trim();
  const val = pair.slice(eqIdx + 1);
  if (key) {
    env[key] = val;
  }
}

const tsconfigPath = path.resolve(process.cwd(), "tsconfig.json");
const shouldProtectTsconfig =
  Boolean(env.NEXT_DIST_DIR) &&
  env.NEXT_DIST_DIR !== ".next" &&
  fs.existsSync(tsconfigPath);
const originalTsconfig = shouldProtectTsconfig
  ? fs.readFileSync(tsconfigPath, "utf8")
  : null;

function restoreTsconfigIfMutated() {
  if (!shouldProtectTsconfig || originalTsconfig === null) return;
  try {
    const current = fs.readFileSync(tsconfigPath, "utf8");
    if (current !== originalTsconfig) {
      fs.writeFileSync(tsconfigPath, originalTsconfig, "utf8");
    }
  } catch {
    // Abaikan jika tidak bisa membaca/menulis
  }
}

const isWin = process.platform === "win32";
const nextBin = path.resolve(
  process.cwd(),
  "node_modules",
  "next",
  "dist",
  "bin",
  "next"
);
const playwrightBin = path.resolve(
  process.cwd(),
  "node_modules",
  "@playwright",
  "test",
  "cli.js"
);
const child =
  cmd === "next"
    ? spawn(process.execPath, [nextBin, ...cmdArgs], {
        stdio: "inherit",
        env,
        windowsHide: false,
      })
    : cmd === "playwright"
      ? spawn(process.execPath, [playwrightBin, ...cmdArgs], {
          stdio: "inherit",
          env,
          windowsHide: false,
        })
      : cmd === "node"
        ? spawn(process.execPath, cmdArgs, {
            stdio: "inherit",
            env,
            windowsHide: false,
          })
        : spawn(cmd, cmdArgs, {
            stdio: "inherit",
            env,
            shell: isWin,
            windowsHide: false,
          });

function killChildTree() {
  if (!child.pid || child.killed) return;
  try {
    if (isWin) {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch {
    // Proses mungkin sudah selesai
  }
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    killChildTree();
    restoreTsconfigIfMutated();
    process.exit(130);
  });
}

child.on("error", (err) => {
  restoreTsconfigIfMutated();
  console.error(`[with-env] Gagal menjalankan "${cmd}": ${err.message}`);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  restoreTsconfigIfMutated();
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 0);
});
