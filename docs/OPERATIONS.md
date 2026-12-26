# Panduan Operasional Email, Edge Functions & DNS (`docs/OPERATIONS.md`)

Dokumen ini berisi langkah manual yang perlu dijalankan oleh pemilik proyek pada Dashboard Supabase `v-com-id` (`xxygmrowmxiutzynbojl`), Resend, dan DNS domain `v-com.id` sebelum peluncuran produksi.

---

## 1. Status Edge Functions & Infrastruktur Email (`v-com-id` / `xxygmrowmxiutzynbojl`)

### 1.1 Edge Functions

Kedua Edge Function telah di-deploy ke proyek `xxygmrowmxiutzynbojl`:
1. **`send-emails`** (`verify_jwt: false`, autentikasi fail-closed via header `x-cron-secret` perbandingan konstan-waktu; menolak dengan HTTP 503 bila `EMAIL_CRON_SECRET` belum diisi atau < 32 karakter, dan HTTP 401 bila header kosong/salah):
   - URL: `https://xxygmrowmxiutzynbojl.supabase.co/functions/v1/send-emails`
2. **`admin-user-actions`** (`verify_jwt: true`, verifikasi JWT admin + RPC `is_admin()` + wajib `aal2`, tidak pernah memanggil `deleteUser`):
   - URL: `https://xxygmrowmxiutzynbojl.supabase.co/functions/v1/admin-user-actions`

### 1.2 Status Infrastruktur Email Saat Ini (`xxygmrowmxiutzynbojl`)

Status diverifikasi langsung terhadap database `v-com-id` (`xxygmrowmxiutzynbojl`):

| Komponen | Status Saat Ini | Catatan |
|---|---|---|
| Ekstensi `pg_cron` | Aktif | Terpasang di proyek `v-com-id` |
| Ekstensi `pg_net` | Belum aktif | Perlu diaktifkan pemilik proyek sebelum penjadwalan cron |
| Job cron `vcom_send_emails` | Belum aktif | Belum dijadwalkan; menunggu `pg_net` + secret Vault |
| Vault secret `email_cron_secret` | Belum diisi | Harus dibuat pemilik proyek di SQL Editor (Bagian 3) |
| Edge secrets (`RESEND_API_KEY`, `EMAIL_CRON_SECRET`) | Belum diisi | `send-emails` fail-closed (HTTP 503) sampai diisi |
| Tabel `public.email_outbox` | Aktif (0 baris) | Trigger bisnis mengisi outbox secara aman (fail-safe) |

Selama `pg_net`, Vault secret, dan `RESEND_API_KEY` belum diisi pemilik proyek, transaksi bisnis tetap berjalan normal (trigger email dibungkus `EXCEPTION WHEN OTHERS`), sementara pengiriman email eksternal berstatus **PENDING** sampai Bagian 2–5 selesai dijalankan.

---

## 2. Mengisi Secret Edge Functions (Tugas Pemilik Proyek)

Jangan pernah menaruh `RESEND_API_KEY` atau `EMAIL_CRON_SECRET` di Vercel, `.env`, atau Git. Isi melalui **Supabase Dashboard → Edge Functions → Secrets** (atau Supabase CLI):

```bash
# Buat rahasia acak 32 byte untuk EMAIL_CRON_SECRET:
openssl rand -hex 32

# Set secrets di Supabase CLI (project ref: xxygmrowmxiutzynbojl)
supabase secrets set --project-ref xxygmrowmxiutzynbojl \
  RESEND_API_KEY="re_..." \
  EMAIL_CRON_SECRET="<hasil-openssl-rand-hex-32>" \
  EMAIL_FROM="V-com <notifikasi@v-com.id>" \
  SITE_URL="https://v-com.id" \
  ADMIN_URL="https://admin.v-com.id"
```

---

## 3. Mengisi Supabase Vault & Menjadwalkan `pg_cron` + `pg_net` (1 Menit)

Jalankan SQL berikut **satu kali** di **SQL Editor Supabase (`xxygmrowmxiutzynbojl`)** — jangan pernah commit rahasia ke migration:

```sql
-- 1. Simpan EMAIL_CRON_SECRET di Supabase Vault (sama persis dengan secret Edge Function)
SELECT vault.create_secret('<hasil-openssl-rand-hex-32>', 'email_cron_secret', 'Shared secret untuk Edge Function send-emails');

-- 2. Pastikan ekstensi pg_cron & pg_net aktif
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 3. Jadwalkan pengiriman email setiap 1 menit
SELECT cron.schedule(
  'vcom_send_emails',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://xxygmrowmxiutzynbojl.supabase.co/functions/v1/send-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_cron_secret' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  $$
);
```

---

## 4. Konfigurasi Custom SMTP Supabase Auth (Resend SMTP) & Templat Auth

> **Peringatan:** Layanan email bawaan Supabase memiliki batas pengiriman sangat rendah (sekitar 2–4 email/jam) dan **tidak layak untuk produksi**.

1. Buka **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**.
2. Aktifkan **Enable Custom SMTP** dan isi kredensial Resend SMTP:
   - **Host:** `smtp.resend.com`
   - **Port:** `465` (SSL) atau `587` (STARTTLS)
   - **Username:** `resend`
   - **Password:** `<RESEND_API_KEY>`
   - **Sender email:** `no-reply@v-com.id`
   - **Sender name:** `V-com`
3. Buka **Authentication → Email Templates** dan tempel templat bilingual ID/EN dari folder [docs/email/auth-templates/](file:///d:/V-com.id/docs/email/auth-templates/):
   - `confirm-signup.html` → **Confirm signup**
   - `reset-password.html` → **Reset password**
   - `change-email.html` → **Change email address**
   - `invite-user.html` → **Invite user**

---

## 5. Pengaturan DNS Domain Pengirim (`v-com.id`)

Tambahkan record DNS berikut pada penyedia DNS domain `v-com.id` sesuai panel verifikasi domain Resend:

| Tipe | Host / Name | Nilai | Tujuan |
|---|---|---|---|
| `TXT` | `@` (atau subdomain pengirim) | `v=spf1 include:_spf.resend.com ~all` | **SPF** — mengizinkan server Resend mengirim atas nama domain |
| `TXT` / `CNAME` | `resend._domainkey` (ikuti 3 record DKIM dari Resend) | *(dari dashboard Resend)* | **DKIM** — tanda tangan kriptografis keaslian email |
| `TXT` | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@v-com.id; pct=100` | **DMARC** — kebijakan perlindungan spoofing domain (tingkatkan ke `p=reject` setelah pemantauan 2 minggu) |

---

## 6. Keputusan Retensi Data & Anonimisasi Auth

- Saat admin menjalankan `admin_anonymize_user` di `/admin/privasi`, PII di tabel `public.*` dan berkas pribadi dihapus, sedangkan baris transaksi keuangan (`orders`, `rfq`) tetap dipertahankan secara anonim untuk integritas pembukuan.
- Selanjutnya admin menekan **"Selesaikan anonimisasi akun"** yang memanggil Edge Function `admin-user-actions` (wajib JWT admin `aal2`) untuk mengubah email di `auth.users` menjadi `deleted+<uuid>@invalid.local`, melepas MFA, dan memblokir login jangka panjang **tanpa** memanggil `deleteUser` (mencegah penghapusan berantai FK).

---

## 7. Cadangan & Pemulihan (Backup & Restore)

### 7.1 Fakta Paket Supabase Free vs Pro (per 2026-12-07)

- **Supabase Free Plan:** tidak menyertakan cadangan otomatis harian (Daily Backups) maupun Point-in-Time Recovery (PITR), dan proyek yang tidak menerima trafik selama sekitar 7 hari dapat dijeda (*paused*) otomatis oleh Supabase.
- **Supabase Pro Plan:** menyertakan cadangan otomatis harian (retensi 7 hari), tidak dijeda karena inaktivitas, dan menyediakan add-on PITR.
- **Rekomendasi produksi:** gunakan minimal **Supabase Pro** saat situs sudah menerima transaksi pelanggan nyata, atau aktifkan cadangan terenkripsi mingguan di bawah ini sebagai pengaman tambahan (hanya pada repositori **private**).

### 7.2 Mengaktifkan Workflow Cadangan Terenkripsi (`.github/workflows/backup.yml`)

Workflow cadangan **nonaktif secara default** dan menolak berjalan bila repositori bersifat publik (`github.event.repository.private == true`).

1. **Buat pasangan kunci enkripsi `age` secara lokal (jangan pernah simpan kunci privat di Git):**
   ```bash
   age-keygen -o vcom-backup-identity.txt
   # Simpan file vcom-backup-identity.txt di password manager / brankas offline.
   # Salin baris "public key: age1..." ke GitHub Secret BACKUP_AGE_PUBLIC_KEY.
   ```
2. **Buat peran Postgres baca-saja (read-only) untuk `pg_dump`:**
   Jalankan di SQL Editor Supabase (ganti `<STRONG_PASSWORD>`):
   ```sql
   CREATE ROLE vcom_backup_ro LOGIN PASSWORD '<STRONG_PASSWORD>';
   GRANT USAGE ON SCHEMA public TO vcom_backup_ro;
   GRANT SELECT ON ALL TABLES IN SCHEMA public TO vcom_backup_ro;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO vcom_backup_ro;
   ```
   Simpan connection string session pooler peran `vcom_backup_ro` ke GitHub Secret `BACKUP_DATABASE_URL`.
3. **Aktifkan variabel repositori:**
   Di **GitHub Repository -> Settings -> Secrets and variables -> Actions -> Variables**, buat `BACKUP_ENABLED` = `true`.
4. **Cakupan cadangan:**
   - Workflow mencadangkan skema + data `public` dalam format custom terenkripsi `age` (`.dump.age`) dengan retensi artefak 30 hari.
   - **Catatan Supabase Storage:** `pg_dump` hanya mencadangkan metadata objek di Postgres, **bukan** berkas biner di bucket Storage (`product-images`, `blog-images`, `payment-proofs`, `service-photos`). Untuk mencadangkan berkas Storage, sinkronkan bucket secara berkala ke penyimpanan objek terpisah (mis. S3/R2 terenkripsi) menggunakan CLI/skrip operator dengan kredensial terisolasi, atau aktifkan fitur cadangan/replikasi tingkat paket Supabase Pro.

### 7.3 Prosedur Pemulihan (Restore Runbook) & Latihan Pemulihan

1. Unduh artefak `.dump.age` terbaru dari GitHub Actions (atau salinan offline).
2. Dekripsi secara lokal menggunakan kunci privat `age`:
   ```bash
   age -d -i vcom-backup-identity.txt -o vcom-backup.dump vcom-backup-YYYYMMDDTHHMMSSZ.dump.age
   ```
3. Uji pemulihan **terlebih dahulu** ke database staging/kosong (bukan langsung menimpa produksi):
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$STAGING_DATABASE_URL" vcom-backup.dump
   ```
4. Verifikasi jumlah baris tabel inti (`products`, `orders`, `rfq`, `service_tickets`, `warranties`) dan jalankan `npm run db:test` terhadap lingkungan staging.
5. **Target RPO / RTO (dengan cadangan mingguan + Supabase Pro harian):**
   - Cadangan mingguan GitHub Actions: RPO <= 7 hari, RTO <= 60 menit.
   - Supabase Pro Daily Backups: RPO <= 24 jam, RTO <= 30 menit (dengan PITR: RPO hitungan menit).
   - Jadwalkan latihan pemulihan (*restore drill*) minimal sekali per kuartal.

---

## 8. Pemantauan, Log & Uptime

### 8.1 Endpoint Kesehatan (`GET /api/health`)

- Endpoint `GET /api/health` bersifat dinamis (`force-dynamic`), tanpa cookie, dengan header `Cache-Control: no-store`.
- Melakukan pemeriksaan baca ringan ke Postgres (timeout 3 detik) menggunakan klien anon publik.
- Mengembalikan HTTP `200` (`{"status":"ok","db":"ok","time":"..."}`) saat sehat, atau HTTP `503` (`{"status":"degraded","db":"error","time":"..."}`) saat basis data gagal dihubungi, tanpa membocorkan detail error internal maupun versi perangkat lunak.
- Dikecualikan dari `robots.txt` (`/api/`) dan `sitemap.xml`.

### 8.2 Pemantauan Uptime Eksternal (Opsi Gratis)

Arahkan monitor HTTP eksternal (interval 5 menit, verifikasi status `200` dan substring `"status":"ok"`) ke `https://v-com.id/api/health`:
1. **UptimeRobot (Free):** mendukung hingga 50 monitor interval 5 menit dengan notifikasi email/webhook.
2. **Better Stack Uptime / Cronitor (Free tier):** mendukung pemeriksaan multi-wilayah dan halaman status sederhana.

### 8.3 Log Aplikasi & Basis Data

- **Vercel Runtime Logs:** periksa error server Next.js melalui **Vercel Dashboard -> Project -> Logs**. Helper terstruktur `src/lib/logging.ts` mencatat hanya `timestamp`, `level`, `route`, `code`, dan `digest` (tanpa PII, cookie, atau isi body request).
- **Supabase Logs & Advisors:** periksa **Supabase Dashboard -> Logs (Postgres, Auth, Edge Functions)** serta **Advisors (Security & Performance)** secara berkala setiap bulan.
- **Pelacakan Error Lanjutan (Opsional):** jika trafik produksi meningkat, evaluasi layanan error tracking yang disetujui pemilik dan catat di `scripts/check-free-stack.mjs` dengan `sendDefaultPii: false`.

---

## 9. Keberlangsungan Mode Gratis (Tanpa Biaya Bulanan)

Panduan ringkas menjaga V-com.id tetap hidup dan aman pada paket gratis *(periksa dokumentasi resmi terbaru masing-masing layanan, diperiksa pada 2026-12-15)*:

1. **Pemantau Uptime Gratis ke `/api/health`:**
   - Daftarkan `GET https://<domain-anda>/api/health` pada layanan pemantau uptime gratis (mis. UptimeRobot / cron monitor gratis, interval 5 menit).
   - Selain memberi peringatan bila situs turun, ping berkala ke `/api/health` melakukan kueri ringan ke database sehingga membantu mencegah proyek **Supabase Free** dijeda otomatis karena inaktivitas.
2. **Cadangan Database Mingguan Gratis (`.github/workflows/backup.yml`):**
   - Aktifkan `BACKUP_ENABLED=true`, kunci publik `age`, dan `DATABASE_URL` pada GitHub Actions Secrets (gratis untuk repo privat selama berada dalam batas menit bulanan GitHub Actions — *periksa batas terbaru*).
3. **Cadangan Storage Manual (Berkala):**
   - Karena `pg_dump` hanya mencadangkan skema & tabel (bukan berkas biner Supabase Storage), jadwalkan unduh manual berkala atas bucket `product-images`, `site-assets`, dan `blog-images` (serta arsip bukti bayar yang masih aktif) ke penyimpanan lokal/Google Drive terenkripsi pemilik.
4. **Kapan Meningkatkan ke Paket Berbayar:**
   - **Hosting:** segera sebelum menerima transaksi komersial nyata bila memakai Vercel Hobby (syarat Hobby khusus non-komersial — lihat [docs/FREE_STACK.md](FREE_STACK.md)).
   - **Database:** saat transaksi harian aktif dan butuh daily backup + PITR otomatis (Supabase Pro).
   - **Email:** saat volume melebihi ~50–80 email/hari atau sudah memiliki domain `.id` sendiri.

---

## 10. Email Auth Supabase Gratis (Custom SMTP Gmail — Panduan Pemilik)

> **Status:** Panduan manual (BELUM diterapkan otomatis). Email bawaan Supabase Auth memiliki batas laju pengiriman yang sangat rendah dan hanya cocok untuk pengujian awal *(periksa dokumentasi resmi Supabase Auth & Google Gmail terbaru, diperiksa pada 2026-12-15)*.

Untuk mengirim email **konfirmasi pendaftaran** dan **reset kata sandi** tanpa domain berbayar:

1. **Aktifkan Verifikasi 2 Langkah & Buat Sandi Aplikasi (App Password) di Gmail Toko (`viacomputertangerang@gmail.com`):**
   - Buka [Google Account → Security](https://myaccount.google.com/security), aktifkan **2-Step Verification**.
   - Buka **App Passwords**, buat sandi baru bernama `Supabase Auth V-com`, salin 16 karakter sandi tersebut (jangan pernah simpan di git).
2. **Atur Custom SMTP di Supabase Dashboard (`v-com-id` / `xxygmrowmxiutzynbojl`):**
   - Buka **Project Settings → Authentication → SMTP Settings → Enable Custom SMTP**:
     - Sender email: `viacomputertangerang@gmail.com`
     - Sender name: `V-com`
     - Host: `smtp.gmail.com`
     - Port: `465` (SSL) atau `587` (STARTTLS)
     - Username: `viacomputertangerang@gmail.com`
     - Password: *(16 karakter Sandi Aplikasi)*
3. **Tempel Templat HTML Auth:**
   - Buka **Authentication → Email Templates** dan salin templat HTML siap pakai dari folder `docs/email/auth-templates/` ke masing-masing templat (*Confirm signup*, *Reset password*, *Magic Link*).
4. **Catatan Batas & Risiko:**
   - Gmail memiliki batas kirim harian dan kebijakan anti-spam sendiri (*periksa dokumentasi Google terbaru, 2026-12-15*). Bila trafik registrasi meningkat atau sudah memiliki domain `.id`, pindahkan SMTP Auth ke penyedia domain sendiri (mis. Resend SMTP).
