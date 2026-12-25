# Panduan Persiapan & Rilis Dua Situs di Netlify (Gratis) — Via Computama

Dokumen ini merangkum kecocokan teknis Next.js 15 di Netlify, batas paket gratis, daftar environment variable (nama saja, tanpa nilai rahasia), dan langkah deploy **2 situs terpisah** dari 1 repo (`WagyuuA5/via-com`):
1. **Situs Pelanggan** (mis. `viacomputer.netlify.app`)
2. **Situs Admin** (mis. `admin-viacomputer.netlify.app`)

> **Catatan layanan pihak ketiga *(diperiksa 2026-12-25)***: batas kuota dan syarat paket Netlify dapat berubah sewaktu-waktu — selalu periksa dokumentasi resmi terbaru di `docs.netlify.com` dan `netlify.com/pricing`.

---

## 1. Ringkasan Kecocokan Netlify (Diperiksa 2026-12-25)

| Aspek | Status | Catatan Teknis |
| --- | --- | --- |
| **Next.js 15 App Router** | Cocok | Didukung oleh Netlify Next.js Runtime (`netlify.toml` sudah menyetel `NODE_VERSION = "22"`, `NEXT_DIST_DIR = ".next"`, `publish = ".next"`). |
| **Middleware dua host** | Cocok | `src/middleware.ts` membaca header `Host`, memblokir `/admin`, `/en/admin`, `/admin-auth/*` dengan **404** pada `PUBLIC_HOST`, serta memberi **`X-Robots-Tag: noindex, nofollow`** dan `robots.txt` `Disallow: /` pada `ADMIN_HOST`. |
| **Optimasi gambar (`next/image` & `sharp`)** | Cocok | `<Image />` otomatis memakai **Netlify Image CDN** di edge; `sharp` tetap dipakai server-side saat admin mengunggah gambar (resize + WebP + hapus EXIF/GPS). |
| **Batas unggahan (Server Actions)** | Cocok | Batas payload buffered Netlify Functions adalah **6 MB** (~**4,5 MB** efektif untuk biner setelah overhead Base64). Aplikasi sudah membatasi seluruh unggahan Server Action **`<= 4 MB`** dan mengompresi gambar di browser sebelum unggah. |
| **Header CSP & Keamanan** | Cocok | Diterapkan penuh lewat `src/middleware.ts` (`buildSecurityHeaders`). |
| **Paket Netlify Free (komersial)** | Diizinkan *(dengan batas keras)* | Netlify mengizinkan proyek komersial di paket Free *(periksa syarat terbaru, 2026-12-25)*. Batas terbaru memakai pool **300 kredit/bulan** (hard cap: bila habis, situs dijeda sampai siklus berikutnya — bandwidth ~20 kredit/GB, deploy produksi ~15 kredit/deploy, preview gratis). |

---

## 2. Daftar Environment Variable (NAMA SAJA — Tanpa Nilai Rahasia)

> **DILARANG menyetel `SHOW_DEMO_DATA`, `FORCE_EMPTY_DATA`, atau `SUPABASE_SERVICE_ROLE_KEY` di Netlify.**

### A. Situs Pelanggan (`viacomputer.netlify.app`)
- `APP_ENV` *(isi: `production`)*
- `NEXT_PUBLIC_SITE_URL` *(isi: `https://<slug-pelanggan>.netlify.app`)*
- `NEXT_PUBLIC_APP_URL` *(sama dengan `NEXT_PUBLIC_SITE_URL`)*
- `NEXT_PUBLIC_APP_NAME` *(isi: `Via Computama`)*
- `PUBLIC_HOST` *(isi: `<slug-pelanggan>.netlify.app`, tanpa `https://`)*
- `ADMIN_HOST` *(isi: `<slug-admin>.netlify.app`, tanpa `https://` — mengaktifkan blokir 404 untuk `/admin` di situs pelanggan)*
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`
- `WARRANTY_HASH_SALT` *(acak minimal 32 karakter)*

### B. Situs Admin (`admin-viacomputer.netlify.app`)
- `APP_ENV` *(isi: `production`)*
- `NEXT_PUBLIC_SITE_URL` *(isi: `https://<slug-pelanggan>.netlify.app` — tautan "Kembali ke Situs Pelanggan")*
- `NEXT_PUBLIC_APP_URL` *(sama dengan `NEXT_PUBLIC_SITE_URL`)*
- `NEXT_PUBLIC_APP_NAME` *(isi: `Via Computama`)*
- `PUBLIC_HOST` *(isi: `<slug-pelanggan>.netlify.app`, tanpa `https://`)*
- `ADMIN_HOST` *(isi: `<slug-admin>.netlify.app`, tanpa `https://` — mengaktifkan permukaan admin + `noindex`)*
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`
- `WARRANTY_HASH_SALT` *(sama dengan situs pelanggan)*

---

## 3. Langkah Deploy Satu per Satu (Saat Anda Siap Rilis)

1. **Rapikan branch rilis di GitHub** (lihat urutan merge di laporan Fase 17).
2. **Buat Situs 1 (Pelanggan)** di Netlify Dashboard → **Add new site → Import an existing project → GitHub → `WagyuuA5/via-com`**:
   - Branch to deploy: branch rilis Anda (`main` setelah dibuat, atau `feat/phase-5-cart-checkout`).
   - Build settings otomatis terbaca dari `netlify.toml` (`npm run build`, publish `.next`).
   - Ubah nama situs (mis. `viacomputer` → `viacomputer.netlify.app`).
   - Isi seluruh environment variable **Daftar A** (jangan isi `SHOW_DEMO_DATA`).
3. **Buat Situs 2 (Admin)** dari repo yang **sama** (`WagyuuA5/via-com`):
   - Ubah nama situs (mis. `admin-viacomputer` → `admin-viacomputer.netlify.app`).
   - Isi seluruh environment variable **Daftar B** (pastikan `PUBLIC_HOST` dan `ADMIN_HOST` persis sama di kedua situs; jangan isi `SHOW_DEMO_DATA`).
4. **Perbarui Redirect URL & Secrets di Supabase (`v-com-id` / `xxygmrowmxiutzynbojl`)**:
   - **Authentication → URL Configuration**:
     - Site URL: `https://<slug-pelanggan>.netlify.app`
     - Additional Redirect URLs:
       - `https://<slug-pelanggan>.netlify.app/api/auth/callback`
       - `https://<slug-admin>.netlify.app/api/auth/admin-callback`
   - **Edge Functions → Secrets**:
     - `SITE_URL` = `https://<slug-pelanggan>.netlify.app`
     - `ADMIN_URL` = `https://<slug-admin>.netlify.app`
5. **Tambahkan kedua hostname ke Cloudflare Turnstile**:
   - `<slug-pelanggan>.netlify.app` dan `<slug-admin>.netlify.app` di menu **Turnstile → Via Computama → Settings → Hostname Management**.
6. **Verifikasi pasca-deploy**:
   - Buka `https://<slug-pelanggan>.netlify.app/admin` dan `/en/admin` → harus **404 Not Found**.
   - Buka `https://<slug-admin>.netlify.app/robots.txt` → harus `Disallow: /`, dan cek header respons memiliki `X-Robots-Tag: noindex, nofollow`.
   - Buka `https://<slug-admin>.netlify.app/sewa` → harus **404 Not Found**.
   - Uji unggah foto 6 MB di preview/admin untuk memastikan kompresi klien <= 4 MB bekerja lancar.

---

## 4. Urutan Merge Branch & Prosedur Rollback (Dipindahkan dari `MERGE_PLAN.md`)

Seluruh fase 6–16 (`feat/phase-6-delivery` s.d. `feat/phase-15-corporate-ui`) telah terverifikasi sebagai leluhur (`git merge-base --is-ancestor`) dari branch PR #6 (`feat/phase-16-simplify`).

### Urutan Merge Aman
1. Tinjau **PR #6** (`feat/phase-16-simplify` → `feat/phase-5-cart-checkout`) di GitHub, pastikan seluruh status check CI hijau, lalu merge menggunakan **"Create a merge commit"**.
2. Buat branch `main` dari `feat/phase-5-cart-checkout` yang baru di-merge:
   ```bash
   git fetch origin
   git checkout -b main origin/feat/phase-5-cart-checkout
   git tag -a v1.0.0 -m "Via Computama v1.0.0 Production Release"
   git push -u origin main --follow-tags
   ```
3. Di GitHub → **Settings → Branches**, ubah **Default branch** menjadi `main` dan aktifkan Branch Protection (`Require pull request`, `Require status checks`, `Disallow force push`).
4. Hubungkan kedua situs Netlify (Pelanggan & Admin) ke branch `main`.

### Prosedur Rollback
- **Rollback cepat di Netlify**: buka **Deploys** pada situs terkait dan klik **Publish deploy** pada versi stabil sebelumnya.
- **Rollback Git pada `main`**: jangan gunakan `git push --force`; gunakan `git revert -m 1 <merge-commit-sha>` pada branch hotfix lalu merge ke `main`.
- **Database**: terapkan migration korektif baru atau pulihkan dari cadangan sesuai [docs/OPERATIONS.md](OPERATIONS.md).
