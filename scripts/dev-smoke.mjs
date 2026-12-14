#!/usr/bin/env node
/**
 * Uji asap server dev terisolasi (`npm run dev:smoke`):
 * - Menjalankan `next dev` pada port 3100 dengan distDir sementara `.next-dev-smoke`
 * - Fase 1 (mode jalur): meminta /, /en, /sewa, /beli, /blog, /pengantaran, /api/health
 *   dan memastikan status 200 serta log bebas MODULE_NOT_FOUND / ENOENT
 * - Fase 2 (mode dua host): admin.localhost:3100/ -> redirect ke /login,
 *   localhost:3100/admin -> 404, log bebas MODULE_NOT_FOUND / ENOENT
 * - Mematikan server beserta pohon proses anak & memastikan port 3100 bebas
 *
 * Opsi:
 *   --fresh   Hapus `.next-dev-smoke` sebelum mulai (simulasi cache dingin)
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const PORT = Number(process.env.DEV_SMOKE_PORT || "3100");
const useTurbopack = process.argv.includes("--turbopack");
const DIST_DIR = useTurbopack ? ".next-dev-smoke-turbo" : ".next-dev-smoke";
const isWin = process.platform === "win32";
const isFresh = process.argv.includes("--fresh");
const cwd = process.cwd();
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

function httpGetNoRedirect(hostHeader, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path: reqPath,
        method: "GET",
        headers: {
          Host: hostHeader,
          "User-Agent": "VcomDevSmoke/1.0",
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.setTimeout(90_000, () => {
      req.destroy(new Error(`Timeout meminta ${hostHeader}${reqPath}`));
    });
    req.on("error", reject);
    req.end();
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
    // Abaikan jika sudah mati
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

async function waitForServerReady(timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await httpGetNoRedirect(`localhost:${PORT}`, "/api/health");
      if (res.status === 200) return true;
    } catch {
      // Server belum siap
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const NEXT_BIN = path.resolve(cwd, "node_modules", "next", "dist", "bin", "next");

function startDevServer(extraEnv) {
  const env = {
    ...process.env,
    NEXT_DIST_DIR: DIST_DIR,
    ...extraEnv,
  };

  const logs = [];
  const nextArgs = [NEXT_BIN, "dev", "-p", String(PORT)];
  if (useTurbopack) nextArgs.push("--turbopack");

  const child = spawn(
    process.execPath,
    nextArgs,
    {
      stdio: ["ignore", "pipe", "pipe"],
      env,
      detached: !isWin,
    }
  );

  child.stdout.on("data", (d) => logs.push(d.toString("utf8")));
  child.stderr.on("data", (d) => logs.push(d.toString("utf8")));

  return { child, logs };
}

const checks = [];
function record(name, pass, detail) {
  checks.push({ name, pass, detail });
  console.log(`  [${pass ? "PASS" : "FAIL"}] ${name} — ${detail}`);
}

const distPath = path.join(cwd, DIST_DIR);
const cacheMode = isFresh
  ? "DINGIN (--fresh, distDir dihapus dulu)"
  : fs.existsSync(distPath)
    ? "HANGAT (distDir sudah ada)"
    : "DINGIN (distDir belum ada)";

console.log(
  `=== V-com.id Dev Smoke Test (mode=${useTurbopack ? "turbopack" : "webpack"}, port=${PORT}, distDir=${DIST_DIR}, cache=${cacheMode}) ===`
);

if (isFresh && fs.existsSync(distPath)) {
  fs.rmSync(distPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}

if (!(await isPortFree(PORT))) {
  console.error(`[dev-smoke] Port ${PORT} sedang terpakai. Hentikan proses pada port ${PORT} lalu coba lagi.`);
  process.exit(1);
}

let activeChild = null;
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    killTree(activeChild);
    restoreTsconfigIfMutated();
    process.exit(130);
  });
}

// =========================================================================
// FASE 1: Mode Jalur (PUBLIC_HOST="", ADMIN_HOST="")
// =========================================================================
console.log("\n-- Fase 1: Mode jalur (PUBLIC_HOST & ADMIN_HOST kosong) --");
const phase1 = startDevServer({ PUBLIC_HOST: "", ADMIN_HOST: "" });
activeChild = phase1.child;

try {
  const ready = await waitForServerReady();
  record("p1_server_ready", ready, ready ? `port ${PORT} siap` : "timeout menunggu /api/health");

  if (ready) {
    const routes = ["/", "/en", "/sewa", "/beli", "/blog", "/pengantaran", "/api/health"];
    for (const r of routes) {
      const res = await httpGetNoRedirect(`localhost:${PORT}`, r);
      const loc = res.headers.location ? ` location=${res.headers.location}` : "";
      record(`p1_get_${r}`, res.status === 200, `HTTP ${res.status}${loc}`);
    }
  }

  const combinedLogs = phase1.logs.join("");
  const hasModuleNotFound = combinedLogs.includes("MODULE_NOT_FOUND");
  const hasEnoent = combinedLogs.includes("ENOENT");
  record(
    "p1_logs_clean",
    !hasModuleNotFound && !hasEnoent,
    !hasModuleNotFound && !hasEnoent
      ? "0 MODULE_NOT_FOUND, 0 ENOENT"
      : `ditemukan error pada log (MODULE_NOT_FOUND=${hasModuleNotFound}, ENOENT=${hasEnoent})`
  );
  if (hasModuleNotFound || hasEnoent) {
    const errLines = combinedLogs
      .split(/\r?\n/)
      .filter((l) => l.includes("MODULE_NOT_FOUND") || l.includes("ENOENT"))
      .slice(0, 5);
    for (const l of errLines) console.error(`    LOG: ${l}`);
  }
} finally {
  killTree(phase1.child);
  activeChild = null;
  const freed = await waitForPortFree(PORT);
  record("p1_port_freed", freed, freed ? `port ${PORT} bebas` : `port ${PORT} masih tertahan`);
}

// =========================================================================
// FASE 2: Mode Dua Host (localhost:3100 & admin.localhost:3100)
// =========================================================================
console.log("\n-- Fase 2: Mode dua host (localhost & admin.localhost) --");
const phase2 = startDevServer({
  PUBLIC_HOST: `localhost:${PORT}`,
  ADMIN_HOST: `admin.localhost:${PORT}`,
});
activeChild = phase2.child;

try {
  const ready = await waitForServerReady();
  record("p2_server_ready", ready, ready ? `port ${PORT} siap` : "timeout menunggu /api/health");

  if (ready) {
    const adminRoot = await httpGetNoRedirect(`admin.localhost:${PORT}`, "/");
    const loc = String(adminRoot.headers.location ?? "");
    record(
      "p2_admin_root_redirect_login",
      [302, 307].includes(adminRoot.status) && loc.includes("/login"),
      `HTTP ${adminRoot.status} location=${loc}`
    );

    const pubAdmin = await httpGetNoRedirect(`localhost:${PORT}`, "/admin");
    record(
      "p2_public_admin_404",
      pubAdmin.status === 404,
      `HTTP ${pubAdmin.status}`
    );
  }

  const combinedLogs = phase2.logs.join("");
  const hasModuleNotFound = combinedLogs.includes("MODULE_NOT_FOUND");
  const hasEnoent = combinedLogs.includes("ENOENT");
  record(
    "p2_logs_clean",
    !hasModuleNotFound && !hasEnoent,
    !hasModuleNotFound && !hasEnoent
      ? "0 MODULE_NOT_FOUND, 0 ENOENT"
      : `ditemukan error pada log (MODULE_NOT_FOUND=${hasModuleNotFound}, ENOENT=${hasEnoent})`
  );
  if (hasModuleNotFound || hasEnoent) {
    const errLines = combinedLogs
      .split(/\r?\n/)
      .filter((l) => l.includes("MODULE_NOT_FOUND") || l.includes("ENOENT"))
      .slice(0, 5);
    for (const l of errLines) console.error(`    LOG: ${l}`);
  }
} finally {
  killTree(phase2.child);
  activeChild = null;
  const freed = await waitForPortFree(PORT);
  record("p2_port_freed", freed, freed ? `port ${PORT} bebas` : `port ${PORT} masih tertahan`);
}

restoreTsconfigIfMutated();

const failed = checks.filter((c) => !c.pass);
console.log(`\nRingkasan dev-smoke: ${checks.length - failed.length}/${checks.length} PASS, ${failed.length} FAIL`);
if (failed.length > 0) {
  process.exit(1);
}
