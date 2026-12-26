#!/usr/bin/env node
/**
 * Prewarm rute utama server dev V-com.id (`npm run dev:prewarm`).
 * Meminta berurutan rute publik (id/en), akun, dan host admin (bila mode dua host)
 * agar Next.js mengompilasinya lebih dulu sebelum sesi pengembangan dimulai.
 *
 * Opsi:
 *   --port=3000      Port server dev (default 3000)
 *   --two-host       Sertakan prewarm host admin (admin.localhost:<port>/login)
 */
import http from "node:http";

const args = process.argv.slice(2);
const portArg = args.find((a) => a.startsWith("--port="));
const PORT = Number(portArg ? portArg.split("=")[1] : process.env.DEV_PORT || "3000");
const twoHost = args.includes("--two-host") || Boolean(process.env.ADMIN_HOST);

function httpGet(hostHeader, reqPath) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path: reqPath,
        method: "GET",
        headers: {
          Host: hostHeader,
          "User-Agent": "VcomDevPrewarm/1.0",
        },
      },
      (res) => {
        res.resume();
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            ms: Math.round(performance.now() - started),
          });
        });
      }
    );
    req.setTimeout(120_000, () => {
      req.destroy(new Error(`Timeout pada ${hostHeader}${reqPath}`));
    });
    req.on("error", reject);
    req.end();
  });
}

console.log(`=== V-com.id Dev Prewarm (localhost:${PORT}${twoHost ? " + admin.localhost" : ""}) ===`);

try {
  const health = await httpGet(`localhost:${PORT}`, "/api/health");
  if (health.status !== 200) {
    console.error(`[dev:prewarm] /api/health mengembalikan HTTP ${health.status}. Pastikan server dev hidup.`);
    process.exit(1);
  }
} catch {
  console.error(`[dev:prewarm] Tidak dapat terhubung ke localhost:${PORT}. Jalankan "npm run dev" atau "npm run dev:fast" terlebih dahulu.`);
  process.exit(1);
}

const targets = [
  { host: `localhost:${PORT}`, path: "/" },
  { host: `localhost:${PORT}`, path: "/en" },
  { host: `localhost:${PORT}`, path: "/sewa" },
  { host: `localhost:${PORT}`, path: "/beli" },
  { host: `localhost:${PORT}`, path: "/penawaran" },
  { host: `localhost:${PORT}`, path: "/pengantaran" },
  { host: `localhost:${PORT}`, path: "/servis" },
  { host: `localhost:${PORT}`, path: "/garansi" },
  { host: `localhost:${PORT}`, path: "/blog" },
  { host: `localhost:${PORT}`, path: "/kontak" },
  { host: `localhost:${PORT}`, path: "/tentang" },
  { host: `localhost:${PORT}`, path: "/login" },
  { host: `localhost:${PORT}`, path: "/akun" },
];

if (twoHost) {
  targets.push({ host: `admin.localhost:${PORT}`, path: "/login" });
} else {
  targets.push({ host: `localhost:${PORT}`, path: "/admin" });
}

console.log("\n| Host | Rute | Status | Waktu (ms) |");
console.log("|---|---|---:|---:|");

let totalMs = 0;
for (const t of targets) {
  try {
    const res = await httpGet(t.host, t.path);
    totalMs += res.ms;
    console.log(`| \`${t.host}\` | \`${t.path}\` | ${res.status} | ${res.ms} |`);
  } catch (err) {
    console.log(`| \`${t.host}\` | \`${t.path}\` | ERR | ${err instanceof Error ? err.message : String(err)} |`);
  }
}

console.log(`\nPrewarm selesai (${targets.length} rute, total ${(totalMs / 1000).toFixed(1)}s).`);
