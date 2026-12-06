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
  SITE_URL="https://v-com.id"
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
