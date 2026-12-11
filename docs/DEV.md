# Panduan Pengembangan Lokal (`docs/DEV.md`)

Panduan ringkas satu halaman untuk menjaga server pengembangan (`next dev`) V-com.id selalu stabil di Windows, macOS, dan Linux.

---

## 1. Menjalankan Server Dev

- **Mode jalur (default, admin di `/admin`):**
  ```powershell
  npm run dev
  ```
  Buka `http://localhost:3000` (publik) dan `http://localhost:3000/admin` (panel admin).
- **Mode dua host (tanpa mengubah `.env.local`):**
  ```powershell
  npm run dev:two-host
  ```
  Menjalankan dev dengan `PUBLIC_HOST=localhost:3000` dan `ADMIN_HOST=admin.localhost:3000`.
  - Publik: `http://localhost:3000` (`/admin` mengembalikan **404**).
  - Admin: `http://admin.localhost:3000` (URL bersih `/`, `/login`, `/produk`, dst.).

---

## 2. Aturan Emas: Satu Proses Next per Folder Build

Jangan pernah menjalankan dua proses Next.js terhadap folder build yang sama — hal ini memicu galat `MODULE_NOT_FOUND`, `ENOENT .next/routes-manifest.json`, `build-manifest.json`, dan korupsi cache webpack (`pack.gz_`).

Seluruh perintah telah diisolasi otomatis melalui `NEXT_DIST_DIR` (`next.config.ts` + `scripts/with-env.mjs`):

| Perintah | Folder Build (`NEXT_DIST_DIR`) | Port Default |
|---|---|---|
| `npm run dev` / `npm run dev:two-host` | `.next` (khusus dev) | `3000` |
| `npm run build` / `npm run start` | `.next-build` | `3000` |
| `npm run test:e2e` / `npm run test:e2e:public` | `.next-e2e` | `3005` |
| `npm run test:e2e:two-host` | `.next-e2e-host` | `3006` |
| `npm run dev:smoke` | `.next-dev-smoke` | `3100` |

> Playwright (`playwright.config.ts`) otomatis mengelola `webServer` terisolasi dengan `reuseExistingServer: false` dan mematikan pohon proses anak (`taskkill /T /F` di Windows) ketika suite selesai atau gagal.

---

## 3. Diagnosis, Pembersihan & Uji Asap

- **Diagnosis lingkungan (`npm run doctor`):**
  Memeriksa versi Node (`engines.node`), keberadaan `.env.local` dan nama kunci wajib (tanpa mencetak nilai), port `3000/3005/3006/3100` + PID, integritas `.next`, ruang disk kosong pada drive proyek dan `TEMP`, serta mode admin (jalur vs host).
- **Pembersihan aman (`npm run clean`):**
  Menghapus `.next`, `.next-*`, `node_modules/.cache`, `test-results`, dan `playwright-report`. Menolak berjalan bila server dev di port `3000` masih hidup (gunakan `npm run clean -- --force` hanya jika benar-benar diperlukan).
- **Uji asap dev (`npm run dev:smoke`):**
  Memulai `next dev` terisolasi di port `3100` (`.next-dev-smoke`), menguji rute utama (`/`, `/en`, `/sewa`, `/beli`, `/blog`, `/pengantaran`, `/api/health`) serta mode dua host (`admin.localhost:3100/` -> `/login`, `localhost:3100/admin` -> `404`), memastikan 0 `MODULE_NOT_FOUND`/`ENOENT`, lalu menutup server & membebaskan port. Gunakan `--fresh` untuk uji cache dingin.

---

## 4. Catatan Console Ninja & Antivirus (Windows)

- **Ekstensi VS Code Console Ninja:** nonaktifkan Console Ninja untuk workspace ini (atau matikan sementara saat dev). Console Ninja menyuntikkan hook dan mengunci berkas di dalam `.next` yang sering menyebabkan galat `ENOENT` dan `rename ... pack.gz_` di Windows.
- **Windows Defender / Antivirus:** tambahkan folder proyek (`d:\V-com.id\.next`, `.next-*`, `node_modules`) ke daftar pengecualian pemindaian real-time agar pemindaian tidak mengunci berkas cache webpack saat `rename` atomik berlangsung.

---

## 5. Penanganan Disk Penuh (`C:` / `TEMP`)

Galat `Caching failed for pack ... rename ... pack.gz_` atau kegagalan Chromium Playwright sering terjadi bila drive proyek atau drive `TEMP` (`C:\`) hampir penuh (< 5 GB).

1. Jalankan `npm run doctor` untuk melihat sisa ruang pada **Disk Proyek** dan **Disk TEMP**.
2. Kosongkan ruang pada drive `C:` minimal **5 GB** (bersihkan Recycle Bin, Windows Temp, cache browser/npm: `npm cache clean --force`).
3. Sebagai solusi sementara jika drive `D:` longgar, arahkan `TEMP` & `TMP` ke drive `D:` pada sesi PowerShell sebelum menjalankan dev/test:
   ```powershell
   New-Item -ItemType Directory -Force D:\Temp | Out-Null
   $env:TEMP = "D:\Temp"; $env:TMP = "D:\Temp"
   ```
