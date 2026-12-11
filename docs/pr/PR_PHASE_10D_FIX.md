# PR Summary — Phase 10D Fix: Dev Environment Stability, Isolated Build Dirs & Manual Audit Tooling

- **Branch**: `feat/phase-10d-admin-host`
- **Target**: `develop` (sesuai `docs/MERGE_PLAN.md`; belum di-merge, belum di-deploy)
- **Proyek Supabase**: `v-com-id` (`xxygmrowmxiutzynbojl`)

## Akar Masalah yang Diperbaiki

Pengembang lokal mengalami `MODULE_NOT_FOUND ./_rsc_src_messages_en_json.js`, `ENOENT .next/routes-manifest.json` / `build-manifest.json`, `GET /` dan `/en` 500, serta `Caching failed for pack ... rename ... pack.gz_` akibat:
1. `next build` / `next start` / Playwright E2E berbagi folder `.next` yang sama dengan `npm run dev`.
2. Proses `next start` sisa pada port `3005`/`3006` setelah suite E2E.
3. Ruang disk `C:` (`TEMP`) nyaris habis (< 100 MB) yang menggagalkan operasi rename cache/temp.
4. Intervensi ekstensi VS Code Console Ninja dan antivirus pada berkas `.next`.

## Perubahan Utama

### 1. Isolasi Folder Build & Playwright WebServer
- `next.config.ts`: membaca `distDir` dari `NEXT_DIST_DIR` (default `.next`) tanpa mengubah CSP, middleware, atau `serverActions`.
- `scripts/with-env.mjs`: pembungkus lintas-platform tanpa dependensi baru untuk mengisolasi `NEXT_DIST_DIR` sekaligus melindungi `tsconfig.json` dari mutasi otomatis Next.js:
  - `npm run dev` & `npm run dev:two-host`: khusus `.next`
  - `npm run build` & `npm run start`: `.next-build` (Vercel resmi tetap `.next`)
  - `npm run test:e2e` & `npm run test:e2e:public`: `.next-e2e`
  - `npm run test:e2e:two-host`: `.next-e2e-host`
  - `npm run dev:smoke`: `.next-dev-smoke`
- `.gitignore`, `eslint.config.mjs`, `tsconfig.json`: mengecualikan `.next-*`.
- `playwright.config.ts` & `scripts/playwright-webserver.mjs`: `webServer` terkelola dengan pemeriksaan port bebas, `reuseExistingServer: false`, dan terminasi seluruh pohon proses anak (`taskkill /T /F` di Windows) saat selesai atau gagal.

### 2. Alat Diagnosis, Pembersihan & Uji Asap Dev
- `npm run doctor` (`scripts/dev-doctor.mjs`): memeriksa versi Node vs `engines`, `.env.local` (hanya NAMA kunci, tanpa nilai), port `3000/3005/3006/3100` + PID, integritas `.next`, ruang disk proyek & `TEMP` (`fs.statfsSync`), serta mode admin (`jalur` vs `host`).
- `npm run clean` (`scripts/dev-clean.mjs`): menghapus `.next`, `.next-*`, `node_modules/.cache`, `test-results`, `playwright-report`; menolak jika port `3000` hidup kecuali `--force`.
- `npm run dev:two-host`: menjalankan dev dua host (`localhost:3000` + `admin.localhost:3000`) tanpa mengubah `.env.local`.
- `npm run dev:smoke` (`scripts/dev-smoke.mjs`): menguji `next dev` terisolasi pada port `3100` (`.next-dev-smoke`) untuk rute publik utama + mode dua host, bebas `MODULE_NOT_FOUND`/`ENOENT`, dan memastikan port `3100` bebas setelah selesai.

### 3. Konsistensi Variabel Lingkungan Uji
- Menyatukan variabel koneksi DB uji ke `DATABASE_URL` (termasuk `scripts/print-rls-tests.mjs`).
- Menambahkan `npm run check:env-names` (`scripts/check-env-names.mjs`) dan menjalankannya di CI `.github/workflows/ci.yml`.

### 4. Alat Bantu Audit Manual & Dokumentasi
- `scripts/generate-route-inventory.mjs` (`npm run docs:routes` & CI `npm run check:routes`): menghasilkan `docs/ROUTE_INVENTORY.md` (77 berkas rute: publik ID/EN, akun, auth, admin host & jalur, API).
- `docs/MANUAL_AUDIT.md` & `docs/AUDIT_FINDINGS_TEMPLATE.md`: panduan audit manual terstruktur per peran, perangkat, dan bahasa + templat temuan.
- `docs/DEV.md`: panduan dev satu halaman (mode jalur & dua host, aturan satu proses per folder build, `doctor`/`clean`/`dev:smoke`, Console Ninja/antivirus, penanganan disk penuh).
- Pembaruan `docs/TESTING.md`, `docs/CHANGELOG.md`, `docs/FINAL_AUDIT.md` (baris baru #24 "Stabilitas lingkungan dev").

## Bukti Verifikasi

| Gerbang | Perintah | Hasil |
|---|---|---|
| Secret Scan | `npm run scan:secrets` | **PASS** (0 temuan rahasia / berkas `.env` terlarang) |
| Env Names Check | `npm run check:env-names` | **PASS** (0 kemunculan nama env lama; konsisten `DATABASE_URL`) |
| Route Inventory Check | `npm run check:routes` | **PASS** (`docs/ROUTE_INVENTORY.md` mutakhir, 77 berkas rute) |
| i18n Parity | `npm run i18n:check` | **PASS** (623 kunci publik/pelanggan cocok) |
| RPC Coverage | `npm run check:rpc` | **PASS** (60/60 client-callable tertutup, 12 internal) |
| Lint + Admin Guards | `npm run lint` (`eslint` + `check:admin`) | **PASS** (33 berkas rute + 42 Server Action terlindungi `requireAdmin()`) |
| TypeScript | `npm run type-check` | **PASS** (0 error) |
| Unit Tests | `npm test` (Vitest) | **PASS** (21/21 file, 137/137 kasus) |
| Dev Smoke (Dingin) | `node scripts/dev-smoke.mjs --fresh` | **PASS** (15/15: `/`, `/en`, `/sewa`, `/beli`, `/blog`, `/pengantaran`, `/api/health` 200, dua host OK, 0 `MODULE_NOT_FOUND`/`ENOENT`, port 3100 bebas) |
| Dev Smoke (Hangat) | `node scripts/dev-smoke.mjs` | **PASS** (15/15, 0 `MODULE_NOT_FOUND`/`ENOENT`, port 3100 bebas) |
| Production Build Terisolasi | `npm run build` (`.next-build`) | **PASS** (141/141 halaman statis; rute publik tetap `● SSG`/`○ Static`; `tsconfig.json` tetap bersih) |
| E2E Publik (Mode Jalur) | `npm run test:e2e:public` (port 3005, `.next-e2e`) | **PASS** (17/17 kasus; port 3005 & 3006 bebas setelah selesai) |
| E2E Dua Host | `npm run test:e2e:two-host` (port 3006, `.next-e2e-host`) | **PASS** (3/3 kasus; port 3005 & 3006 bebas setelah selesai) |
| RLS Suite Lokal | `$env:E2E_ALLOW_WRITES="1"; npm run db:test` | **PENDING** (membutuhkan `.env.test.local` berisi `DATABASE_URL` pooler `xxygmrowmxiutzynbojl`; 205/205 sudah lulus di Fase 10C tanpa perubahan SQL/migration pada PR ini) |
