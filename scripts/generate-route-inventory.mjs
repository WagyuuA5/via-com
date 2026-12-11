#!/usr/bin/env node
/**
 * Pemindai otomatis src/app untuk menghasilkan docs/ROUTE_INVENTORY.md (`npm run docs:routes`).
 * Gunakan flag `--check` di CI (`npm run check:routes`) untuk memastikan inventaris mutakhir.
 */
import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const appDir = path.join(cwd, "src", "app");
const outPath = path.join(cwd, "docs", "ROUTE_INVENTORY.md");
const isCheck = process.argv.includes("--check");

function walkRoutes(dir, acc = []) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkRoutes(full, acc);
    } else if (entry.name === "page.tsx" || entry.name === "route.ts") {
      acc.push(full);
    }
  }
  return acc;
}

function exampleSegment(seg) {
  if (seg === "[slug]") return "contoh-slug";
  if (seg === "[id]") return "contoh-id";
  return seg;
}

function toCleanSegments(relFromApp) {
  const parts = relFromApp.split("/").slice(0, -1); // buang page.tsx / route.ts
  return parts.filter((p) => !p.startsWith("(") || !p.endsWith(")"));
}

function detectModule(group, cleanPath) {
  if (group === "api") {
    if (cleanPath.includes("/health")) return "Health Check & Monitoring";
    if (cleanPath.includes("admin-callback")) return "OAuth/Callback Admin (Host Admin)";
    if (cleanPath.includes("callback")) return "OAuth/Callback Pelanggan";
    return "API";
  }
  if (group === "auth") {
    if (cleanPath.startsWith("/admin-auth")) return "Autentikasi Admin (V-com Admin)";
    return "Autentikasi Pelanggan";
  }
  if (group === "admin") {
    const sub = cleanPath.replace(/^\/admin\/?/, "");
    if (!sub) return "Admin — Dasbor Ringkasan";
    const head = sub.split("/")[0];
    const map = {
      blog: "Admin — Blog CMS",
      email: "Admin — Antrean Email",
      garansi: "Admin — Garansi Perangkat",
      kategori: "Admin — Kategori Produk",
      keamanan: "Admin — Keamanan & MFA TOTP",
      laporan: "Admin — Laporan & Ekspor CSV",
      "log-audit": "Admin — Log Audit",
      peluncuran: "Admin — Kesiapan Peluncuran",
      pengantaran: "Admin — Pengantaran & Zona",
      pengaturan: "Admin — Pengaturan Perusahaan",
      pengguna: "Admin — Manajemen Pengguna & Peran",
      pesan: "Admin — Pesan Kontak",
      pesanan: "Admin — Pesanan, Pembayaran & Surat Jalan",
      privasi: "Admin — Permintaan Privasi UU PDP",
      produk: sub.includes("/stok") ? "Admin — Buku Besar Stok" : "Admin — Katalog Produk",
      rfq: "Admin — Penawaran Sewa (RFQ)",
      servis: "Admin — Tiket Servis & Tanda Terima",
      sistem: "Admin — Sistem & Berkas Yatim",
    };
    return map[head] ?? `Admin — ${head}`;
  }
  if (group === "account") {
    if (cleanPath === "/checkout") return "Keranjang & Checkout";
    if (cleanPath.startsWith("/servis/baru")) return "Tiket Servis (Buat Baru)";
    if (cleanPath.includes("/penawaran")) return "Akun — Penawaran Sewa (RFQ)";
    if (cleanPath.includes("/pesanan")) return "Akun — Pesanan & Pembayaran";
    if (cleanPath.includes("/servis")) return "Akun — Tiket Servis";
    if (cleanPath.includes("/garansi")) return "Akun — Garansi Perangkat";
    if (cleanPath.includes("/alamat")) return "Akun — Buku Alamat";
    if (cleanPath.includes("/profil")) return "Akun — Profil & Kata Sandi";
    if (cleanPath.includes("/privasi")) return "Akun — Privasi UU PDP";
    return "Akun — Ringkasan Pelanggan";
  }
  // Publik
  if (cleanPath === "/") return "Beranda";
  if (cleanPath.startsWith("/sewa")) return "Katalog Sewa";
  if (cleanPath.startsWith("/beli")) return "Katalog Beli";
  if (cleanPath.startsWith("/penawaran")) return "Penawaran Sewa Korporat (RFQ)";
  if (cleanPath.startsWith("/keranjang")) return "Keranjang Belanja";
  if (cleanPath.startsWith("/pengantaran")) return "Pengantaran Mandiri & Zona";
  if (cleanPath.startsWith("/servis")) return "Layanan Servis";
  if (cleanPath.startsWith("/garansi")) return "Cek Garansi Publik";
  if (cleanPath.startsWith("/blog")) return "Blog & Artikel";
  if (cleanPath.startsWith("/kontak")) return "Formulir Kontak";
  if (cleanPath.startsWith("/tentang")) return "Tentang Perusahaan";
  if (
    cleanPath.startsWith("/kebijakan-") ||
    cleanPath.startsWith("/syarat-")
  ) {
    return "Halaman Legal";
  }
  if (cleanPath.startsWith("/dev/")) return "Utilitas Dev (Hanya Development)";
  return "Publik";
}

const files = walkRoutes(appDir);

const groups = {
  public: [],
  account: [],
  auth: [],
  admin: [],
  api: [],
};

for (const file of files) {
  const relFromApp = path.relative(appDir, file).split(path.sep).join("/");
  const relFromRoot = path.relative(cwd, file).split(path.sep).join("/");
  const cleanSegs = toCleanSegments(relFromApp);

  // 1. API
  if (cleanSegs[0] === "api") {
    const apiPath = "/" + cleanSegs.join("/");
    const isAdminCb = apiPath === "/api/auth/admin-callback";
    const isHealth = apiPath === "/api/health";
    groups.api.push({
      route: apiPath,
      source: relFromRoot,
      publicUrl: `http://localhost:3000${apiPath}`,
      adminUrl:
        isHealth || isAdminCb
          ? `http://admin.localhost:3000${apiPath}`
          : "404 (tidak tersedia di host admin)",
      access: isAdminCb ? "admin (callback auth)" : "anon / user / admin",
      unauthorized: isAdminCb
        ? "Redirect /login?error=forbidden + signOut"
        : isHealth
          ? "HTTP 503 bila DB tidak terjangkau"
          : "Redirect /login?error=auth_callback",
      module: detectModule("api", apiPath),
    });
    continue;
  }

  // 2. Admin Auth (/(admin-auth)/admin-auth/*)
  if (cleanSegs[0] === "admin-auth") {
    const subPath = "/" + cleanSegs.slice(1).join("/");
    groups.auth.push({
      route: `/admin-auth${subPath} (rewrite host admin: ${subPath})`,
      source: relFromRoot,
      publicUrl: `404 (diblokir di semua mode pada localhost:3000/admin-auth${subPath})`,
      adminUrl: `http://admin.localhost:3000${subPath}`,
      access: "anon (hanya host admin)",
      unauthorized: "404 di host publik; sesi non-admin ditolak & signOut",
      module: detectModule("auth", `/admin-auth${subPath}`),
    });
    continue;
  }

  // 3. Admin (/(admin)/admin/**)
  if (cleanSegs[0] === "admin") {
    const adminExampleSegs = cleanSegs.map(exampleSegment);
    const pathModeRoute = "/" + adminExampleSegs.join("/");
    const hostModeRoute =
      adminExampleSegs.length === 1
        ? "/"
        : "/" + adminExampleSegs.slice(1).join("/");
    groups.admin.push({
      route: "/" + cleanSegs.join("/"),
      source: relFromRoot,
      publicUrl: `http://localhost:3000${pathModeRoute} (mode jalur; 404 pada mode host)`,
      adminUrl: `http://admin.localhost:3000${hostModeRoute}`,
      access: "admin (MFA aal2 bila aktif)",
      unauthorized:
        "Mode host: 404 di host publik, redirect /login di host admin; Mode jalur: redirect /login",
      module: detectModule("admin", "/" + cleanSegs.join("/")),
    });
    continue;
  }

  // 4. Localized routes ([locale]/...)
  if (cleanSegs[0] === "[locale]") {
    const rest = cleanSegs.slice(1);
    const rawPath = rest.length === 0 ? "/" : "/" + rest.join("/");
    const examplePath =
      rest.length === 0 ? "/" : "/" + rest.map(exampleSegment).join("/");
    const enExamplePath = examplePath === "/" ? "/en" : `/en${examplePath}`;

    const isAuthGroup = relFromApp.includes("/(auth)/");
    const isAccountRoute =
      rawPath === "/checkout" ||
      rawPath === "/servis/baru" ||
      rawPath === "/akun" ||
      rawPath.startsWith("/akun/");

    if (isAuthGroup) {
      groups.auth.push({
        route: `${rawPath} | /en${rawPath}`,
        source: relFromRoot,
        publicUrl: `http://localhost:3000${examplePath} (ID) / http://localhost:3000${enExamplePath} (EN)`,
        adminUrl:
          rawPath === "/register"
            ? "404 (tidak ada pendaftaran di host admin)"
            : `Host admin memakai /admin-auth${rawPath} (bukan rute pelanggan)`,
        access: "anon (pengguna login diarahkan ke /akun)",
        unauthorized: "Redirect /akun bila sudah login",
        module: detectModule("auth", rawPath),
      });
      continue;
    }

    if (isAccountRoute) {
      groups.account.push({
        route: `${rawPath} | /en${rawPath}`,
        source: relFromRoot,
        publicUrl: `http://localhost:3000${examplePath} (ID) / http://localhost:3000${enExamplePath} (EN)`,
        adminUrl: "404 (rute pelanggan diblokir di host admin)",
        access: "user (login diperlukan)",
        unauthorized: "Redirect /login?next=...",
        module: detectModule("account", rawPath),
      });
      continue;
    }

    groups.public.push({
      route: rawPath === "/" ? "/ | /en" : `${rawPath} | /en${rawPath}`,
      source: relFromRoot,
      publicUrl: `http://localhost:3000${examplePath} (ID) / http://localhost:3000${enExamplePath} (EN)`,
      adminUrl: "404 (rute publik diblokir di host admin)",
      access: "anon / user",
      unauthorized: "404 bila slug tidak ditemukan atau di host admin",
      module: detectModule("public", rawPath),
    });
    continue;
  }

  // 5. Lainnya (mis. /dev/ui)
  const otherPath = "/" + cleanSegs.map(exampleSegment).join("/");
  groups.public.push({
    route: "/" + cleanSegs.join("/"),
    source: relFromRoot,
    publicUrl: `http://localhost:3000${otherPath}`,
    adminUrl: "404 (diblokir di host admin)",
    access: "anon (khusus NODE_ENV=development)",
    unauthorized: "404 pada mode produksi",
    module: detectModule("public", otherPath),
  });
}

function renderTable(items) {
  const lines = [
    "| Rute | URL Contoh (`localhost:3000`) | URL Contoh (`admin.localhost:3000`) | Hak Akses | Jika Tidak Berhak | Modul Terkait | Berkas |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const item of items) {
    lines.push(
      `| \`${item.route}\` | ${item.publicUrl} | ${item.adminUrl} | ${item.access} | ${item.unauthorized} | ${item.module} | \`${item.source}\` |`
    );
  }
  return lines.join("\n");
}

const totalRoutes =
  groups.public.length +
  groups.account.length +
  groups.auth.length +
  groups.admin.length +
  groups.api.length;

const markdown = `# Inventaris Rute V-com.id (\`docs/ROUTE_INVENTORY.md\`)

> Dihasilkan otomatis oleh \`npm run docs:routes\` (\`scripts/generate-route-inventory.mjs\`) dari pemindaian \`src/app\`.
> Jangan sunting manual — jalankan \`npm run docs:routes\` setelah menambah, memindah, atau menghapus rute.

## Ringkasan

| Kelompok | Jumlah Berkas Rute |
|---|---|
| Publik (ID & EN + dev util) | ${groups.public.length} |
| Akun (Login Diperlukan, ID & EN) | ${groups.account.length} |
| Auth (Pelanggan & Host Admin) | ${groups.auth.length} |
| Admin (Host Admin & Mode Jalur) | ${groups.admin.length} |
| API | ${groups.api.length} |
| **Total** | **${totalRoutes}** |

---

## 1. Rute Publik (ID dan EN)

${renderTable(groups.public)}

---

## 2. Rute Akun (Login Diperlukan)

${renderTable(groups.account)}

---

## 3. Rute Auth (Pelanggan & Admin)

${renderTable(groups.auth)}

---

## 4. Rute Admin (Host Admin & Mode Jalur)

> Pada mode host (\`npm run dev:two-host\` atau produksi), akses \`/admin/**\` di \`localhost:3000\` mengembalikan **404**, dan akses \`/admin/x\` di \`admin.localhost:3000\` mengembalikan **308** ke \`/x\`.

${renderTable(groups.admin)}

---

## 5. Rute API

${renderTable(groups.api)}
`;

if (isCheck) {
  if (!fs.existsSync(outPath)) {
    console.error(
      "[check:routes] FAIL: docs/ROUTE_INVENTORY.md belum ada. Jalankan: npm run docs:routes"
    );
    process.exit(1);
  }
  const existing = fs.readFileSync(outPath, "utf8").replace(/\r\n/g, "\n");
  const expected = markdown.replace(/\r\n/g, "\n");
  if (existing !== expected) {
    console.error(
      "[check:routes] FAIL: docs/ROUTE_INVENTORY.md tidak mutakhir terhadap src/app. Jalankan: npm run docs:routes"
    );
    process.exit(1);
  }
  console.log(
    `[check:routes] PASS: docs/ROUTE_INVENTORY.md mutakhir (${totalRoutes} berkas rute).`
  );
  process.exit(0);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, markdown, "utf8");
console.log(
  `[docs:routes] Berhasil menghasilkan docs/ROUTE_INVENTORY.md (${totalRoutes} berkas rute).`
);
