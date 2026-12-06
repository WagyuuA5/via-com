# Panduan Operasional Email, Edge Functions & DNS (`docs/OPERATIONS.md`)

Dokumen ini berisi langkah manual yang perlu dijalankan oleh pemilik proyek pada Dashboard Supabase `v-com-id` (`xxygmrowmxiutzynbojl`), Resend, dan DNS domain `v-com.id` sebelum peluncuran produksi.

---

## 1. Status Edge Functions (`v-com-id` / `xxygmrowmxiutzynbojl`)

Kedua Edge Function telah di-deploy aktif ke proyek `xxygmrowmxiutzynbojl`:
1. **`send-emails`** (`verify_jwt: false`, autentikasi via header `x-cron-secret` perbandingan konstan-waktu):
   - URL: `https://xxygmrowmxiutzynbojl.supabase.co/functions/v1/send-emails`
   - Terverifikasi menolak request tanpa secret dengan **HTTP 401**.
2. **`admin-user-actions`** (`verify_jwt: true`, verifikasi JWT admin + RPC `is_admin()` + wajib `aal2`):
   - URL: `https://xxygmrowmxiutzynbojl.supabase.co/functions/v1/admin-user-actions`
   - Terverifikasi menolak request tanpa JWT dengan **HTTP 401**.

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
