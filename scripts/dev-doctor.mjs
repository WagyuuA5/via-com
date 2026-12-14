#!/usr/bin/env node
/**
 * Diagnosis kesehatan lingkungan dev V-com.id (`npm run doctor`).
 * Memeriksa versi Node, .env.local (hanya NAMA kunci, tanpa nilai), port,
 * integritas .next, ruang disk (drive proyek & TEMP), dan mode admin (path vs host).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const cwd = process.cwd();
const rows = [];

function addRow(check, status, detail, fix) {
  rows.push({ check, status, detail, fix });
}

function parseEnvFileKeys(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key) map.set(key, val);
  }
  return map;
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
        if (parts.length < 5) continue;
        const localAddr = parts[1];
        if (localAddr.endsWith(`:${port}`)) {
          return parts[4];
        }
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

// 1. Versi Node vs engines.node
const pkg = JSON.parse(
  fs.readFileSync(path.join(cwd, "package.json"), "utf8")
);
const engineRange = pkg.engines?.node ?? ">=22.0.0 <25.0.0";
const nodeVer = process.versions.node;
const nodeMajor = Number(nodeVer.split(".")[0]);
if (nodeMajor >= 22 && nodeMajor < 25) {
  addRow(
    "Node.js",
    "OK",
    `v${nodeVer} (memenuhi ${engineRange})`,
    "-"
  );
} else {
  addRow(
    "Node.js",
    "GAGAL",
    `v${nodeVer} di luar rentang ${engineRange}`,
    "Pasang Node.js 22 atau 24 LTS sesuai package.json engines.node"
  );
}

// 2. Keberadaan .env.local dan NAMA kunci wajib dev (tanpa pernah mencetak nilai)
const envLocalPath = path.join(cwd, ".env.local");
const envMap = parseEnvFileKeys(envLocalPath);
const requiredDevKeys = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
];

if (!fs.existsSync(envLocalPath)) {
  addRow(
    ".env.local",
    "GAGAL",
    "File .env.local tidak ditemukan",
    "Salin .env.example ke .env.local lalu isi kunci Supabase uji"
  );
} else {
  const missing = requiredDevKeys.filter((k) => {
    const val = (envMap.get(k) ?? process.env[k] ?? "").trim();
    return val.length === 0;
  });
  const hasServiceRole =
    envMap.has("SUPABASE_SERVICE_ROLE_KEY") &&
    (envMap.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim().length > 0;
  const hasSiteUrl = Boolean(
    (envMap.get("NEXT_PUBLIC_SITE_URL") ?? envMap.get("NEXT_PUBLIC_APP_URL") ?? "").trim()
  );
  const saltLen = (
    envMap.get("WARRANTY_HASH_SALT") ??
    process.env.WARRANTY_HASH_SALT ??
    ""
  ).trim().length;

  if (hasServiceRole) {
    addRow(
      ".env.local",
      "GAGAL",
      "Kunci terlarang SUPABASE_SERVICE_ROLE_KEY terdeteksi",
      "Hapus SUPABASE_SERVICE_ROLE_KEY dari .env.local segera"
    );
  } else if (missing.length > 0) {
    addRow(
      ".env.local",
      "GAGAL",
      `Kunci wajib kosong: ${missing.join(", ")}`,
      "Isi kunci yang kosong di .env.local (lihat .env.example)"
    );
  } else if (!hasSiteUrl || saltLen < 32) {
    const notes = [];
    if (!hasSiteUrl) notes.push("NEXT_PUBLIC_SITE_URL kosong (fallback localhost:3000)");
    if (saltLen < 32) notes.push("WARRANTY_HASH_SALT < 32 karakter (dev pakai fallback, build produksi butuh >= 32)");
    addRow(
      ".env.local",
      "PERINGATAN",
      `Kunci wajib dev ada; catatan: ${notes.join("; ")}`,
      "Lengkapi NEXT_PUBLIC_SITE_URL dan WARRANTY_HASH_SALT (>= 32 karakter) di .env.local"
    );
  } else {
    addRow(
      ".env.local",
      "OK",
      `Lengkap (${requiredDevKeys.join(", ")}, NEXT_PUBLIC_SITE_URL, WARRANTY_HASH_SALT)`,
      "-"
    );
  }
}

// 3. Port 3000, 3005, 3006, 3100
for (const port of [3000, 3005, 3006, 3100]) {
  const active = await isPortListening(port);
  const pid = active ? getListeningPid(port) : null;
  if (active) {
    const label = port === 3000 ? "server dev" : port === 3100 ? "dev-smoke" : "sisa E2E/start";
    addRow(
      `Port ${port}`,
      "PERINGATAN",
      `Terpakai (${label}${pid ? `, PID=${pid}` : ""})`,
      pid
        ? `Hentikan jika tidak dibutuhkan: taskkill /PID ${pid} /T /F`
        : `Tutup proses yang menggunakan port ${port}`
    );
  } else {
    addRow(`Port ${port}`, "OK", "Bebas", "-");
  }
}

// 4. Integritas .next
const nextDir = path.join(cwd, ".next");
if (!fs.existsSync(nextDir)) {
  addRow(
    "Integritas .next",
    "OK",
    "Folder .next belum ada (bersih)",
    "-"
  );
} else {
  const routesManifest = fs.existsSync(path.join(nextDir, "routes-manifest.json"));
  const buildManifest = fs.existsSync(path.join(nextDir, "build-manifest.json"));
  const missingManifests = [];
  if (!routesManifest) missingManifests.push("routes-manifest.json");
  if (!buildManifest) missingManifests.push("build-manifest.json");

  if (missingManifests.length === 0) {
    addRow(
      "Integritas .next",
      "OK",
      "routes-manifest.json dan build-manifest.json tersedia",
      "-"
    );
  } else {
    addRow(
      "Integritas .next",
      "PERINGATAN",
      `.next ada tetapi hilang: ${missingManifests.join(", ")} (kemungkinan rusak/tercampur)`,
      "Hentikan dev server lalu jalankan: npm run clean"
    );
  }
}

// 5. Ruang disk kosong pada drive proyek & drive TEMP
function checkDisk(label, targetPath) {
  try {
    const stats = fs.statfsSync(targetPath);
    const freeBytes = Number(stats.bavail) * Number(stats.bsize);
    const freeGB = freeBytes / (1024 ** 3);
    const rootLabel = path.parse(path.resolve(targetPath)).root || targetPath;

    if (freeGB < 2) {
      addRow(
        label,
        "GAGAL",
        `${rootLabel} tersisa ${freeGB.toFixed(2)} GB (< 2 GB)`,
        `Kosongkan ruang pada ${rootLabel} minimal 5 GB (atau alihkan TEMP ke drive longgar)`
      );
    } else if (freeGB < 5) {
      addRow(
        label,
        "PERINGATAN",
        `${rootLabel} tersisa ${freeGB.toFixed(2)} GB (< 5 GB)`,
        `Kosongkan ruang pada ${rootLabel} agar cache webpack/Playwright tidak gagal`
      );
    } else {
      addRow(label, "OK", `${rootLabel} tersisa ${freeGB.toFixed(2)} GB`, "-");
    }
    return { rootLabel, freeGB };
  } catch (err) {
    addRow(
      label,
      "PERINGATAN",
      `Tidak dapat membaca statfs (${err instanceof Error ? err.message : String(err)})`,
      "Periksa ruang disk secara manual"
    );
    return { rootLabel: "", freeGB: null };
  }
}

const projectDisk = checkDisk("Disk Proyek", cwd);
const tempDir = os.tmpdir();
const tempDisk = checkDisk("Disk TEMP", tempDir);

// 5b. Cek apakah TEMP/TMP mengarah ke C: yang hampir penuh sementara drive proyek berbeda & longgar
if (
  process.platform === "win32" &&
  tempDisk.rootLabel.toUpperCase().startsWith("C:") &&
  tempDisk.freeGB !== null &&
  tempDisk.freeGB < 5 &&
  projectDisk.rootLabel &&
  !projectDisk.rootLabel.toUpperCase().startsWith("C:") &&
  (projectDisk.freeGB ?? 0) >= 10
) {
  addRow(
    "Arah TEMP/TMP",
    "PERINGATAN",
    `TEMP (${tempDir}) berada di ${tempDisk.rootLabel} (${tempDisk.freeGB.toFixed(2)} GB), sedangkan ${projectDisk.rootLabel} longgar`,
    `Jalankan: New-Item -ItemType Directory -Force ${projectDisk.rootLabel}Temp | Out-Null; $env:TEMP="${projectDisk.rootLabel}Temp"; $env:TMP="${projectDisk.rootLabel}Temp"`
  );
} else {
  addRow("Arah TEMP/TMP", "OK", `TEMP=${tempDir}`, "-");
}

// 5c. Deteksi Console Ninja (NODE_OPTIONS / env terkait)
const nodeOptions = process.env.NODE_OPTIONS ?? "";
const ninjaEnvKeys = Object.keys(process.env).filter((k) =>
  /console.?ninja|wallaby/i.test(k)
);
const hasNinjaInNodeOptions = /console.?ninja|wallaby/i.test(nodeOptions);
if (hasNinjaInNodeOptions || ninjaEnvKeys.length > 0) {
  addRow(
    "Console Ninja",
    "PERINGATAN",
    `Terdeteksi (${hasNinjaInNodeOptions ? "NODE_OPTIONS" : ninjaEnvKeys.join(", ")})`,
    "Nonaktifkan ekstensi Console Ninja untuk workspace ini (Disable Workspace) agar tidak memperlambat & mengunci .next"
  );
} else {
  addRow("Console Ninja", "OK", "Tidak terdeteksi di NODE_OPTIONS / env", "-");
}

// 5d. Saran pengecualian Windows Defender pada Windows
if (process.platform === "win32") {
  addRow(
    "Windows Defender",
    "OK",
    "Pastikan folder proyek (.next, .next-*, node_modules) dikecualikan dari pemindaian real-time",
    "Windows Security > Virus & threat protection > Exclusions > tambahkan folder proyek"
  );
}

// 6. Mode host vs mode jalur (ADMIN_HOST / PUBLIC_HOST)
const adminHost = (process.env.ADMIN_HOST ?? envMap.get("ADMIN_HOST") ?? "").trim();
const publicHost = (process.env.PUBLIC_HOST ?? envMap.get("PUBLIC_HOST") ?? "").trim();
if (adminHost && publicHost) {
  addRow(
    "Mode Admin",
    "OK",
    `Mode HOST aktif (PUBLIC_HOST=${publicHost}, ADMIN_HOST=${adminHost})`,
    "-"
  );
} else if (adminHost || publicHost) {
  addRow(
    "Mode Admin",
    "PERINGATAN",
    `Konfigurasi parsial (PUBLIC_HOST=${publicHost || "(kosong)"}, ADMIN_HOST=${adminHost || "(kosong)"})`,
    "Isi keduanya untuk mode host, atau kosongkan keduanya untuk mode jalur (/admin)"
  );
} else {
  addRow(
    "Mode Admin",
    "OK",
    "Mode JALUR (/admin pada localhost:3000); gunakan npm run dev:two-host untuk uji dua host",
    "-"
  );
}

// Cetak tabel rapi
const colW = {
  check: Math.max(12, ...rows.map((r) => r.check.length)),
  status: 10,
  detail: Math.max(20, ...rows.map((r) => r.detail.length)),
};

const pad = (s, w) => String(s).padEnd(w);
console.log("=== V-com.id Dev Doctor ===");
console.log(
  `${pad("PEMERIKSAAN", colW.check)} | ${pad("STATUS", colW.status)} | ${pad("DETAIL", colW.detail)} | SARAN PERBAIKAN`
);
console.log(
  `${"-".repeat(colW.check)}-+-${"-".repeat(colW.status)}-+-${"-".repeat(colW.detail)}-+----------------`
);
for (const r of rows) {
  console.log(
    `${pad(r.check, colW.check)} | ${pad(r.status, colW.status)} | ${pad(r.detail, colW.detail)} | ${r.fix}`
  );
}

const okCount = rows.filter((r) => r.status === "OK").length;
const warnCount = rows.filter((r) => r.status === "PERINGATAN").length;
const failCount = rows.filter((r) => r.status === "GAGAL").length;
console.log(
  `\nRingkasan: ${okCount} OK, ${warnCount} PERINGATAN, ${failCount} GAGAL`
);

if (failCount > 0) {
  process.exit(1);
}
