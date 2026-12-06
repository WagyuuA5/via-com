# Panduan Peluncuran Produksi / Go-Live Runbook (`docs/LAUNCH.md`)

Jalankan seluruh langkah berikut secara **berurutan** saat mempersiapkan peluncuran produksi V-com.id.

---

## 1. Keputusan Paket Infrastruktur & Biaya

Verifikasi harga terbaru langsung pada halaman resmi masing-masing penyedia sebelum berlangganan (tidak mencantumkan angka harga tetap yang dapat berubah).

| Layanan | Opsi Awal (Staging / Uji) | Rekomendasi Produksi | Alasan Keputusan |
|---|---|---|---|
| **Vercel** | Hobby (non-komersial) | **Pro** (komersial) | Lisensi komersial resmi, log runtime lebih panjang, dukungan tim, region `sin1` |
| **Supabase** | Free (tanpa daily backup; pause jika inaktif ~7 hari) | **Pro** | Cadangan otomatis harian (7 hari), tidak dijeda saat inaktif, kuota DB/Storage produksi |
| **Resend** | Free (kuota harian terbatas) | Free / Pro sesuai volume | Pengiriman email transaksional + Custom SMTP Supabase Auth dengan SPF/DKIM/DMARC |
| **Cloudflare Turnstile** | Free | Free | Proteksi anti-bot formulir publik (kontak, cek garansi, auth) |
| **Uptime Monitor** | UptimeRobot / Better Stack Free | Free / Pro | Pemantauan `GET /api/health` setiap 5 menit dengan alert email/webhook |

---

## 2. Pra-Peluncuran: Supabase Produksi

1. Pastikan seluruh 31 migration (`0001` sampai `0031`) sudah diterapkan ke proyek Supabase produksi.
2. Verifikasi **Supabase Advisors** (`Security` dan `Performance`): 0 temuan `ERROR` / `CRITICAL`.
3. Set secrets Edge Functions (`send-emails` dan `admin-user-actions`):
   - `RESEND_API_KEY`, `EMAIL_CRON_SECRET` (`openssl rand -hex 32`), `EMAIL_FROM`, `SITE_URL=https://v-com.id`.
4. Aktifkan `pg_cron` + `pg_net`, simpan `email_cron_secret` di **Supabase Vault**, dan jadwalkan cron `vcom_send_emails` per 1 menit (lihat [docs/OPERATIONS.md](OPERATIONS.md)).
5. Konfigurasi **Custom SMTP** Supabase Auth ke Resend (`smtp.resend.com`) dan tempel templat email bilingual dari `docs/email/auth-templates/`.
6. Konfigurasi **Auth URL Configuration**:
   - Site URL: `https://v-com.id`
   - Redirect URLs: `https://v-com.id/**`, `https://www.v-com.id/**`
7. Aktifkan akun admin pertama dan daftarkan **TOTP MFA** (`aal2`), lalu pastikan `app_settings.admin_mfa_required = true`.

---

## 3. Pra-Peluncuran: DNS & Domain (`v-com.id`)

1. Hubungkan domain `v-com.id` (dan redirect `www.v-com.id` -> `v-com.id`) pada proyek Vercel (region `sin1`).
2. Tambahkan record DNS verifikasi email Resend: **SPF**, **DKIM** (3 record), dan **DMARC** (`p=quarantine`, tingkatkan ke `p=reject` setelah 2 minggu pemantauan).
3. Verifikasi sertifikat TLS aktif (HTTPS otomatis di Vercel).

---

## 4. Pra-Peluncuran: Vercel Environment Variables

Isi seluruh variabel berikut di **Vercel -> Project Settings -> Environment Variables (Production)** — **jangan pernah** menambahkan `SUPABASE_SERVICE_ROLE_KEY`:

- `NEXT_PUBLIC_SITE_URL=https://v-com.id`
- `NEXT_PUBLIC_APP_URL=https://v-com.id`
- `NEXT_PUBLIC_APP_NAME=V-com`
- `NEXT_PUBLIC_WHATSAPP_NUMBER=<nomor-whatsapp-resmi>`
- `NEXT_PUBLIC_SUPABASE_URL=<url-supabase-produksi>`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key-produksi>`
- `WARRANTY_HASH_SALT=<hasil-openssl-rand-hex-32>`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<turnstile-site-key>`
- `TURNSTILE_SECRET_KEY=<turnstile-secret-key>`

Jalankan `LAUNCH_STRICT=1 npm run check:prelaunch` di lingkungan yang memuat variabel produksi dan pastikan keluar dengan kode `0` (0 pemblokir).

---

## 5. Pengisian Data Nyata & Pembersihan Data Demo

1. Masuk ke `/admin/pengaturan` dan ganti seluruh data placeholder (nama perusahaan, alamat kantor, nomor telepon/WhatsApp, rekening bank transfer, jam operasional, email staf notifikasi).
2. Buka `/admin/peluncuran` dan jalankan pembersihan data demo (atau pastikan 0 produk/artikel demo tersisa).
3. Input katalog kategori, produk nyata, foto produk, zona pengantaran, dan artikel blog awal.
4. Uji end-to-end 1 pengiriman email nyata (mis. kirim pesan kontak uji -> pastikan masuk ke `email_outbox` dan terkirim `sent` via Resend).

---

## 6. Verifikasi Pasca-Deploy (Hari H)

1. Jalankan skrip verifikasi otomatis terhadap URL produksi:
   ```bash
   npm run check:deployed -- https://v-com.id
   ```
   Pastikan seluruh 14 pemeriksaan (HSTS, CSP, nosniff, Referrer-Policy, Permissions-Policy, `sin1`, `/admin`, `/en/admin`, `robots.txt`, `sitemap.xml`, 404, `/api/health`, cache aset statis) berstatus **PASS**.
2. Jalankan Playwright publik mode baca-saja terhadap produksi:
   ```bash
   E2E_READ_ONLY=1 BASE_URL=https://v-com.id npm run test:e2e:public
   ```
3. Daftarkan `https://v-com.id/api/health` pada monitor uptime eksternal (interval 5 menit) dan uji notifikasi alert.
4. Jika repositori GitHub bersifat private dan menggunakan cadangan mingguan, set `BACKUP_DATABASE_URL`, `BACKUP_AGE_PUBLIC_KEY`, dan `BACKUP_ENABLED=true`, lalu jalankan 1 kali via `workflow_dispatch` dan verifikasi dekripsi artefak.

---

## 7. Rencana Rollback Darurat

1. **Rollback Aplikasi (Vercel — < 1 menit):** Buka **Vercel Dashboard -> Deployments**, pilih deployment stabil terakhir, lalu klik **Promote to Production** (atau `vercel rollback`).
2. **Rollback Database:** Jangan menghapus migration yang sudah berjalan. Untuk bug fungsi/policy, terapkan migration korektif baru; untuk kerusakan data berat, lakukan pemulihan dari cadangan harian Supabase Pro atau artefak `.dump.age` sesuai prosedur di [docs/OPERATIONS.md](OPERATIONS.md).
3. **Isolasi Insiden Email:** Jika terjadi lonjakan error pengiriman, hentikan sementara job cron `SELECT cron.unschedule('vcom_send_emails');` — transaksi bisnis tetap berjalan normal karena trigger bersifat fail-safe.
