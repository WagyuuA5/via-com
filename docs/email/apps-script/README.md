# Panduan Relay Email Gratis via Google Apps Script (`docs/email/apps-script/README.md`)

Panduan langkah demi langkah untuk mengirim email transaksional V-com.id **100% gratis tanpa membeli domain** menggunakan akun Gmail toko (`viacomputertangerang@gmail.com`) dan Google Apps Script.

> **Penting:** Kuota harian akun Gmail / Google Apps Script ditetapkan oleh Google dan dapat berubah sewaktu-waktu. Selalu **periksa dokumentasi resmi Google Apps Script terbaru** *(diperiksa pada 2026-12-15)*.

---

## 1. Langkah Pemasangan di Google Apps Script

1. Login ke [https://script.google.com](https://script.google.com) menggunakan akun Gmail toko (`viacomputertangerang@gmail.com`).
2. Klik **New project**, beri nama **V-com Email Relay**.
3. Hapus isi awal `Code.gs`, lalu salin seluruh isi berkas [Code.gs](Code.gs) ke editor.
4. Buka **Project Settings (ikon gerigi) → Script Properties → Add script property**, lalu tambahkan:
   - `RELAY_SECRET`: string acak minimal 32 karakter (buat via `openssl rand -hex 32`). **Jangan bagikan ke siapa pun.**
   - `DAILY_CAP`: `90` (batas aman di bawah kuota harian Gmail gratis).
   - `REPLY_TO`: `viacomputertangerang@gmail.com`.
5. Klik **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me (`viacomputertangerang@gmail.com`)**
   - Who has access: **Anyone** *(aman karena `doPost` wajib memverifikasi `RELAY_SECRET` secara konstan-waktu)*
6. Klik **Deploy**, berikan izin akses Gmail saat diminta Google, lalu salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).

---

## 2. Menghubungkan ke Supabase Edge Function `send-emails`

Set secret pada proyek Supabase `v-com-id` (`xxygmrowmxiutzynbojl`):

```bash
supabase secrets set \
  EMAIL_PROVIDER=gmail_script \
  GMAIL_RELAY_URL="https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec" \
  GMAIL_RELAY_SECRET="<RELAY_SECRET_YANG_SAMA>" \
  EMAIL_REPLY_TO="viacomputertangerang@gmail.com"
```

---

## 3. Keterbatasan Jujur & Mitigasi

- **Kuota harian terbatas:** Akun Gmail pribadi memiliki kuota harian terbatas *(periksa dokumentasi resmi Google terbaru, 2026-12-15)*. Aplikasi otomatis memprioritaskan email kritis (pembayaran, pesanan, penawaran, tiket servis = prioritas `1`) lewat `email_outbox.priority` dan `app_settings.email_daily_cap` (bawaan `90`). Jika kuota tercapai (`quota_exceeded`), email tetap berstatus `queued` dan otomatis dijadwalkan ulang ke **08:00 WIB hari berikutnya**.
- **Risiko masuk folder Spam (penerima korporat):** Email yang dikirim dari `@gmail.com` tidak memiliki SPF/DKIM domain sendiri sehingga sebagian server email korporat dapat menandainya sebagai promosi/spam.
- **Saran praktis:** pertahankan subjek konsisten (`[V-com] ...`), selalu sertakan versi teks polos + HTML, gunakan `replyTo = viacomputertangerang@gmail.com`, dan minta pelanggan menandai email pertama sebagai *Not Spam*.
- **Migrasi mudah di masa depan:** saat sudah memiliki domain `.id` sendiri, cukup set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, dan `EMAIL_FROM` di Supabase Edge Function Secrets — tanpa mengubah kode aplikasi maupun tabel `email_outbox`.
