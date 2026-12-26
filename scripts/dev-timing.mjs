#!/usr/bin/env node
/**
 * Pengukuran terukur kecepatan server dev Next.js (`scripts/dev-timing.mjs`):
 * - Memulai `next dev` (webpack default atau `--turbopack`) pada port & distDir terisolasi
 * - Mengukur waktu "Ready"
 * - Mengukur waktu permintaan dingin (cold) dan hangat (warm) + jumlah modul yang dikompilasi
 *   untuk rute: /, /en, /sewa, /sewa/<slug>, /penawaran, /blog, /pengantaran
 * - Mencatat peringatan "Serializing big strings" bila muncul
 * - Mencetak tabel hasil dan menutup proses secara bersih
 *
 * Opsi CLI:
 *   --turbopack         Jalankan `next dev --turbopack`
 *   --port=3105         Port terisolasi (default 3105)
 *   --dist-dir=.next-dev-timing  Folder build sementara
 *   --keep-cache        Jangan hapus distDir sebelum mulai
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const args = process.argv.slice(2);
const useTurbopack = args.includes("--turbopack");
const keepCache = args.includes("--keep-cache");
const portArg = args.find((a) => a.startsWith("--port="));
const distArg = args.find((a) => a.startsWith("--dist-dir="));

const PORT = Number(portArg ? portArg.split("=")[1] : process.env.DEV_TIMING_PORT || "3105");
const DIST_DIR = distArg
  ? distArg.split("=")[1]
  : useTurbopack
    ? ".next-dev-timing-turbo"
    : ".next-dev-timing";

const isWin = process.platform === "win32";
const cwd = process.cwd();
const distPath = path.join(cwd, DIST_DIR);
const NEXT_BIN = path.resolve(cwd, "node_modules", "next", "dist", "bin", "next");

const tsconfigPath = path.join(cwd, "tsconfig.json");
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

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "127.0.0.1");
  });
}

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
    // Abaikan
  }
}

async function waitForPortFree(port, timeoutMs = 10_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortFree(port)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function httpGet(reqPath) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path: reqPath,
        method: "GET",
        headers: {
          Host: `localhost:${PORT}`,
          "User-Agent": "VcomDevTiming/1.0",
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const ms = Math.round(performance.now() - started);
          resolve({
            status: res.statusCode ?? 0,
            ms,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.setTimeout(180_000, () => {
      req.destroy(new Error(`Timeout meminta ${reqPath}`));
    });
    req.on("error", reject);
    req.end();
  });
}

function stripAnsi(s) {
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

function parseCompileChunk(chunkText) {
  const clean = stripAnsi(chunkText);
  // Contoh webpack: "✓ Compiled /[locale] in 12.3s (1294 modules)"
  // Contoh turbopack: "✓ Compiled /[locale] in 842ms"
  const lines = clean.split(/\r?\n/);
  let compileTime = "-";
  let modules = "-";
  for (const line of lines) {
    const m = line.match(/Compiled\s+\S+\s+in\s+([0-9.]+(?:ms|s))(?:\s+\((\d+)\s+modules\))?/i);
    if (m) {
      compileTime = m[1];
      if (m[2]) modules = m[2];
    }
  }
  return { compileTime, modules };
}

function extractFirstRentalSlug(html) {
  const matches = [...html.matchAll(/href="\/sewa\/([a-z0-9-]+)"/gi)];
  for (const m of matches) {
    const slug = m[1];
    if (slug && slug !== "sewa") return slug;
  }
  return null;
}

if (!keepCache && fs.existsSync(distPath)) {
  fs.rmSync(distPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}

if (!(await isPortFree(PORT))) {
  console.error(`[dev-timing] Port ${PORT} sedang terpakai.`);
  process.exit(1);
}

const modeLabel = useTurbopack ? "next dev --turbopack" : "next dev (webpack)";
console.log(`=== V-com.id Dev Timing (${modeLabel}, port=${PORT}, distDir=${DIST_DIR}) ===`);

const nextArgs = [NEXT_BIN, "dev", "-p", String(PORT)];
if (useTurbopack) nextArgs.push("--turbopack");

const spawnStart = performance.now();
let readyWallMs = null;
let readyReported = null;
const logChunks = [];

const child = spawn(process.execPath, nextArgs, {
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env,
    NEXT_DIST_DIR: DIST_DIR,
    PUBLIC_HOST: "",
    ADMIN_HOST: "",
  },
  detached: !isWin,
});

function onData(buf) {
  const text = buf.toString("utf8");
  logChunks.push(text);
  if (readyWallMs === null) {
    const clean = stripAnsi(text);
    const m = clean.match(/Ready in\s+([0-9.]+(?:ms|s))/i);
    if (m) {
      readyWallMs = Math.round(performance.now() - spawnStart);
      readyReported = m[1];
    }
  }
}

child.stdout.on("data", onData);
child.stderr.on("data", onData);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    killTree(child);
    restoreTsconfigIfMutated();
    process.exit(130);
  });
}

async function waitUntilReady(timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (readyWallMs !== null) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

const results = [];

try {
  const isReady = await waitUntilReady();
  if (!isReady) {
    console.error("[dev-timing] Timeout menunggu pesan 'Ready in ...' dari next dev.");
    process.exitCode = 1;
  } else {
    console.log(`Ready: ${readyReported} (wall: ${readyWallMs} ms)\n`);

    const baseRoutes = ["/", "/en", "/sewa", "__SEWA_SLUG__", "/penawaran", "/blog", "/pengantaran"];
    let discoveredSlug = null;

    // Fase 1: Permintaan dingin (cold)
    for (const rawRoute of baseRoutes) {
      let route = rawRoute;
      if (rawRoute === "__SEWA_SLUG__") {
        route = discoveredSlug ? `/sewa/${discoveredSlug}` : "/sewa/thinkpad-x1-carbon-gen-11";
      }

      const logStartIdx = logChunks.length;
      const res = await httpGet(route);
      // Tunggu sebentar agar stdout compile log tersiram
      await new Promise((r) => setTimeout(r, 150));
      const newLog = logChunks.slice(logStartIdx).join("");
      const { compileTime, modules } = parseCompileChunk(newLog);

      if (route === "/sewa" && res.status === 200) {
        discoveredSlug = extractFirstRentalSlug(res.body);
      }

      results.push({
        route,
        status: res.status,
        coldMs: res.ms,
        compileTime,
        modules,
        warmMs: null,
      });
    }

    // Fase 2: Permintaan hangat (warm)
    for (const row of results) {
      const res = await httpGet(row.route);
      row.warmMs = res.ms;
      if (res.status !== row.status) {
        row.status = `${row.status}/${res.status}`;
      }
    }

    // Cetak tabel Markdown
    console.log("| Rute | Status | Dingin (ms) | Compile Log | Modul | Hangat (ms) |");
    console.log("|---|---:|---:|---:|---:|---:|");
    for (const r of results) {
      console.log(
        `| \`${r.route}\` | ${r.status} | ${r.coldMs} | ${r.compileTime} | ${r.modules} | ${r.warmMs} |`
      );
    }

    const fullLogs = stripAnsi(logChunks.join(""));
    const bigStringsMatches = fullLogs.match(/Serializing big strings/gi) ?? [];
    const middlewareMatch = fullLogs.match(/Compiled\s+\/middleware\s+in\s+([0-9.]+(?:ms|s))(?:\s+\((\d+)\s+modules\))?/i);
    console.log("");
    console.log(`Ready: ${readyReported} (wall ${readyWallMs} ms)`);
    if (middlewareMatch) {
      console.log(
        `Middleware compile: ${middlewareMatch[1]}${middlewareMatch[2] ? ` (${middlewareMatch[2]} modules)` : ""}`
      );
    }
    console.log(`Peringatan "Serializing big strings": ${bigStringsMatches.length}`);
  }
} finally {
  killTree(child);
  await waitForPortFree(PORT);
  restoreTsconfigIfMutated();
}
