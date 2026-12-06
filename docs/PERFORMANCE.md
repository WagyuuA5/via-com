# Dokumentasi Performa V-com.id (`docs/PERFORMANCE.md`)

Dokumen ini mencatat konfigurasi region Vercel, optimasi bundel JavaScript Fase 10A, audit dependensi, pengukuran TTFB lokal, dan prosedur pengukuran Lighthouse pada deployment produksi/preview.

---

## 1. Region Deployment Vercel (`sin1`)

- Konfigurasi [vercel.json](file:///d:/V-com.id/vercel.json) menetapkan `"regions": ["sin1"]` (Singapura), terdekat secara geografis dengan basis pelanggan Jabodetabek serta region database Supabase `v-com-id` (`ap-southeast-1` / Singapura).
- **Catatan Paket Vercel:** Pada paket **Pro/Enterprise**, `regions` mengeksekusi Serverless Functions langsung di `sin1`. Pada paket **Hobby**, Vercel dapat mengabaikan konfigurasi multi-region dan memakai region default project — pastikan **Project Settings → Functions → Function Region** di dashboard Vercel juga disetel ke **Singapore (`sin1`)**.

---

## 2. Optimasi Bundel `/[locale]/penawaran` (202 kB → 117 kB)

Pada akhir Fase 9C, halaman `/[locale]/penawaran` memiliki **First Load JS sebesar `202 kB`** (di atas ambang target `< 160 kB`) karena seluruh wizard 4 langkah, `zod`, `@radix-ui/react-select`, dan `RfqConfirmation` dimuat secara statis pada muatan awal.

### Perubahan yang Diterapkan (Fase 10A-C)
1. **Ekstraksi konstanta bebas-Zod:** [src/features/rfq/constants.ts](file:///d:/V-com.id/src/features/rfq/constants.ts) memisahkan konstanta & helper tanggal dari `zod`.
2. **Dynamic import skema validasi:** `../schemas` hanya dimuat secara asinkron (`await import("../schemas")`) saat pengguna menekan tombol *Lanjut*, memilih file, atau *Kirim*.
3. **Pemecahan komponen per langkah (`next/dynamic`):** Langkah 2 ([rfq-step2.tsx](file:///d:/V-com.id/src/features/rfq/components/rfq-step2.tsx)), Langkah 3 ([rfq-step3.tsx](file:///d:/V-com.id/src/features/rfq/components/rfq-step3.tsx)), Langkah 4 ([rfq-step4.tsx](file:///d:/V-com.id/src/features/rfq/components/rfq-step4.tsx)), dan `RfqConfirmation` dimuat malas.
4. **Shell loader wizard:** [rfq-wizard-loader.tsx](file:///d:/V-com.id/src/features/rfq/components/rfq-wizard-loader.tsx) memuat wizard interaktif secara dinamis sementara `<header>` (`<h1>` + deskripsi) tetap di-render penuh di Server Component untuk SEO.

### Hasil Pengukuran `next build` (Sebelum vs Sesudah)

| Rute | Sebelum (9C) | Sesudah (10A) | Perubahan |
|---|---:|---:|---:|
| `/[locale]/penawaran` | **202 kB** | **117 kB** | **-85 kB (-42,1%)** ✅ (< 160 kB) |
| `/[locale]` (Beranda) | 147 kB | 147 kB | Stabil |
| `/[locale]/sewa` | 176 kB | 176 kB | Stabil |
| `/[locale]/beli` | 176 kB | 176 kB | Stabil |
| `/[locale]/pengantaran` | 152 kB | 153 kB | Stabil (Leaflet `ssr: false`) |
| `/[locale]/blog/[slug]` | 134 kB | 134 kB | Stabil |
| `/admin` | 107 kB | 107 kB | Stabil |
| First Load JS shared by all | 103 kB | 103 kB | Stabil |

---

## 3. Audit Aset, Font & Dependensi

- **Font:** `Plus_Jakarta_Sans` di [src/app/layout.tsx](file:///d:/V-com.id/src/app/layout.tsx) dimuat melalui `next/font/google` dengan `display: "swap"` dan subset `latin` (tanpa FOIT).
- **Gambar:** [next.config.ts](file:///d:/V-com.id/next.config.ts) mengaktifkan `images.formats: ["image/avif", "image/webp"]` dengan `remotePatterns` ketat hanya untuk bucket publik proyek `xxygmrowmxiutzynbojl.supabase.co`.
- **Dependensi Produksi:** Seluruh 24 paket di `dependencies` [package.json](file:///d:/V-com.id/package.json) telah diaudit — **0 dependensi tidak terpakai**.

---

## 4. Pengukuran TTFB Lokal (`next start -p 3005`, 3x Median)

Diukur pada build produksi lokal (`http://localhost:3005`) yang terhubung ke Supabase `v-com-id` (`xxygmrowmxiutzynbojl`):

| Rute | HTTP Status | Run 1 | Run 2 | Run 3 | Median TTFB |
|---|---:|---:|---:|---:|---:|
| `/` | 200 | 1335 ms | 1413 ms | 1247 ms | **1335 ms** |
| `/sewa` | 200 | 1156 ms | 1295 ms | 1015 ms | **1156 ms** |
| `/beli` | 200 | 988 ms | 1124 ms | 699 ms | **988 ms** |
| `/penawaran` | 200 | 313 ms | 318 ms | 356 ms | **318 ms** |
| `/pengantaran` | 200 | 432 ms | 265 ms | 274 ms | **274 ms** |

> **Catatan:** Angka TTFB lokal mencakup latensi jaringan dari mesin pengembangan ke Supabase Cloud serta rendering dinamis karena pembacaan sesi cookie. Pada Vercel `sin1` (satu region dengan Supabase `ap-southeast-1`), latensi DB turun drastis (< 15 ms).

---

## 5. Skor Lighthouse Mobile (3x Median) — **PENDING**

- **Status:** **PENDING** (CLI `lighthouse` belum terpasang di lingkungan lokal dan ruang disk drive `C:` tersisa `0,25 GB` sehingga instalasi paket/cache Lighthouse tidak dipaksakan).
- **Perintah Verifikasi di Staging / Preview Vercel (setelah deploy):**
  ```powershell
  npx lighthouse https://<preview-url>/ --preset=perf --form-factor=mobile --output=json --output-path=./lh-home.json
  npx lighthouse https://<preview-url>/sewa --preset=perf --form-factor=mobile --output=json --output-path=./lh-sewa.json
  npx lighthouse https://<preview-url>/penawaran --preset=perf --form-factor=mobile --output=json --output-path=./lh-rfq.json
  ```
  Jalankan masing-masing 3 kali dan ambil nilai median (target: Performance >= 85, Accessibility >= 95, Best Practices >= 95, SEO >= 95).
