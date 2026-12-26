# Panduan Pengembangan Lokal (`docs/DEV.md`)

Panduan ringkas satu halaman untuk menjaga server pengembangan (`next dev`) V-com.id selalu stabil di Windows, macOS, dan Linux.

---

## 1. Menjalankan Server Dev

Mulai Fase 11 (Bagian 0), `npm run dev` dan `npm run dev:two-host` menggunakan **Turbopack (`--turbopack`)** secara bawaan setelah lulus seluruh uji `dev:smoke` (15/15 PASS) dan terbukti 9x–24x lebih cepat. Varian webpack lama tetap tersedia via `npm run dev:webpack` dan `npm run dev:webpack:two-host`.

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
- **Prewarm rute utama (opsional setelah dev hidup):**
  ```powershell
  npm run dev:prewarm
  # atau dengan mode dua host:
  npm run dev:prewarm -- --two-host
  ```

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

---

## 6. Benchmark Kecepatan Dev (Sebelum vs Sesudah Bagian 0)

Diukur menggunakan `scripts/dev-timing.mjs` (port terpisah `3105`, cache dingin `distDir` dihapus sebelum mulai):

### A. Waktu Kompilasi & Respons Dev

| Metrik / Rute | Sebelum (`next dev` webpack) | Sesudah (`dev:fast` Turbopack + Bagian 0.3) | Perbaikan |
|---|---:|---:|---:|
| **Ready** | 10.9s (wall 22.084 ms) | **2.9s (wall 6.184 ms)** | 3,6x lebih cepat |
| **Peringatan "Serializing big strings"** | 2 | **0** | Hilang |
| `/` dingin / hangat | 30.870 ms (1.294 mod) / 13.999 ms | **8.200 ms / 940 ms** | 3,8x / 14,9x |
| `/en` dingin / hangat | 9.714 ms / 12.932 ms | **984 ms / 860 ms** | 9,9x / 15,0x |
| `/sewa` dingin / hangat | 58.349 ms (1.457 mod) / 15.008 ms | **3.237 ms / 909 ms** | 18,0x / 16,5x |
| `/sewa/<slug>` dingin / hangat | 39.072 ms (1.434 mod) / 15.609 ms | **2.887 ms / 652 ms** | 13,5x / 23,9x |
| `/penawaran` dingin / hangat | 29.025 ms (1.828 mod) / 11.114 ms | **2.398 ms / 468 ms** | 12,1x / 23,7x |
| `/blog` dingin / hangat | 12.680 ms (1.837 mod) / 9.239 ms | **2.245 ms / 516 ms** | 5,6x / 17,9x |
| `/pengantaran` dingin / hangat | 32.125 ms (1.870 mod) / 12.700 ms | **2.625 ms / 606 ms** | 12,2x / 21,0x |
| **Total suite 7 rute** | 5m 32s | **36s** | **9,2x lebih cepat** |

### B. Ukuran Payload Pesan i18n ke Klien (`NextIntlClientProvider`)

`src/messages/{id,en}.json` dipecah menjadi berkas per namespace (`src/messages/{id,en}/<ns>.json`) dan hanya namespace yang dibutuhkan komponen klien pada rute tersebut yang dikirim ke browser:

| Rute | Sebelum (byte, ID / EN) | Sesudah (byte, ID / EN) | Pengurangan |
|---|---:|---:|---:|
| `/` & `/en` (Beranda & halaman statis) | 40.235 / 38.295 | **2.007 / 1.884** | **-95%** |
| `/sewa`, `/beli`, detail produk | 40.235 / 38.295 | **4.128 / 3.938** | **-90%** |
| `/pengantaran` | 40.235 / 38.295 | **7.870 / 7.467** | **-80%** |
| `/penawaran` | 40.235 / 38.295 | **13.547 / 12.873** | **-66%** |
| `/admin/**` | 40.235 | **733** | **-98%** |

Seluruh 141 rute publik tetap berstatus SSG (`●`) pada `npm run build`, dan `/penawaran` tetap `117 kB` (< 160 kB).

---

## 7. Kapan Memakai `dev` vs `build + start`

- **Gunakan `npm run dev` (Turbopack):** saat menulis kode harian, mengecek perubahan tampilan (HMR), dan debug cepat.
- **Gunakan `npm run build && npm run start`:** untuk audit performa (CLS/LCP/jank/Lighthouse), pengukuran ukuran bundel (`First Load JS`), uji E2E produksi, atau verifikasi akhir sebelum rilis. Jangan menilai performa produksi dari `next dev`.
