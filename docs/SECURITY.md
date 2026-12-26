# Dokumentasi Keamanan V-com.id (`docs/SECURITY.md`)

Dokumen ini merangkum model ancaman, kontrol keamanan berlapis, hasil audit Fase 10A, dan panduan pengaturan keamanan dashboard Supabase sebelum peluncuran produksi.

---

## 1. Model Ancaman & Kontrol Keamanan Berlapis

| Ancaman | Kontrol yang Diterapkan | Lokasi / Bukti |
|---|---|---|
| **Bypass Middleware / Broken Access Control** | Next.js `15.5.29` (patched terhadap CVE-2025-29927); **pertahanan berlapis** di sisi server: seluruh 30 berkas rute `/admin` dan 37 Server Action admin memanggil `requireAdmin()` langsung (diaudit otomatis `npm run check:admin`); di database seluruh RPC admin memeriksa `require_admin_session()` (`is_admin()` + MFA AAL2). | [scripts/check-admin-guards.mjs](file:///d:/V-com.id/scripts/check-admin-guards.mjs), [src/lib/supabase/admin-guard.ts](file:///d:/V-com.id/src/lib/supabase/admin-guard.ts) |
| **Privilege Escalation / Cross-Tenant Data Leak** | Row Level Security (RLS) aktif pada seluruh tabel `public.*`; trigger anti-eskalasi `profiles.role`; fungsi admin/transaksi menggunakan `SECURITY DEFINER` + `SET search_path = public, pg_temp`; hak `EXECUTE` publik dicabut (`10_function_privileges.sql`); kode aplikasi **tidak** menggunakan `SUPABASE_SERVICE_ROLE_KEY`. | [supabase/tests/rls/](file:///d:/V-com.id/supabase/tests/rls/) (11 skrip, seluruhnya PASS) |
| **XSS & Clickjacking** | Header HTTP global di [next.config.ts](file:///d:/V-com.id/next.config.ts): `Content-Security-Policy` enforcing tanpa `unsafe-eval`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, dan `Strict-Transport-Security` (produksi). Konten Markdown blog disanitasi via `rehype-sanitize`. | [next.config.ts](file:///d:/V-com.id/next.config.ts), [tests/e2e/public-flows.spec.ts](file:///d:/V-com.id/tests/e2e/public-flows.spec.ts) |
| **CSRF pada Server Actions** | `experimental.serverActions.allowedOrigins` dikonfigurasi secara eksplisit di [next.config.ts](file:///d:/V-com.id/next.config.ts) hanya untuk domain V-com & origin lokal. | [next.config.ts](file:///d:/V-com.id/next.config.ts) |
| **Open Redirect (`?next=...`)** | Satu utilitas tunggal `sanitizeRedirectPath()` yang menolak protokol eksternal, `//evil.com`, `/\evil.com`, backslash, karakter kontrol, `javascript:`, `data:`, dan variasi URL-encoded. Dipakai di callback Auth & `loginAction`. | [src/lib/security/safe-redirect.ts](file:///d:/V-com.id/src/lib/security/safe-redirect.ts) |
| **File Upload Spoofing (HTML/SVG/EXE berkedok JPG/PDF)** | Validasi **magic bytes** biner di sisi server (`verifyFileMagicBytes`) diterapkan pada **seluruh 5 jalur unggahan**: dokumen RFQ, bukti transfer pesanan, foto tiket servis, gambar produk admin, dan gambar blog admin — selain whitelist MIME, ekstensi, batas ukuran, dan nama acak UUID. | [src/lib/security/magic-bytes.ts](file:///d:/V-com.id/src/lib/security/magic-bytes.ts) |
| **Bot / Spam / Brute Force Form Publik** | Lapisan berlapis: honeypot, waktu isi minimum, rate-limit berbasis hash IP HMAC (`WARRANTY_HASH_SALT` wajib >= 32 karakter di produksi, fail-fast di `next.config.ts`), dan verifikasi server-side **Cloudflare Turnstile** (`verifyTurnstileToken` dengan `TURNSTILE_SECRET_KEY` server-only, fail-closed bila site key aktif tanpa secret) pada form kontak, cek garansi, dan dukungan `captchaToken` Auth. | [src/lib/security/turnstile.ts](file:///d:/V-com.id/src/lib/security/turnstile.ts), [src/lib/env.ts](file:///d:/V-com.id/src/lib/env.ts) |
| **Kebocoran Dokumen Privat Storage** | Bucket `rfq-documents`, `payment-proofs`, dan `service-photos` bersifat privat; seluruh 6 pemanggilan `createSignedUrl` di kode aplikasi menggunakan TTL **300 detik** (<= 5 menit). | `src/features/{rfq,orders,service,admin}/queries*.ts` |

---

## 1B. Rincian Header Content-Security-Policy (CSP)

Header lengkap yang dikirim oleh [next.config.ts](file:///d:/V-com.id/next.config.ts):
```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://xxygmrowmxiutzynbojl.supabase.co https://*.tile.openstreetmap.org https://unpkg.com; font-src 'self' data:; connect-src 'self' https://xxygmrowmxiutzynbojl.supabase.co wss://xxygmrowmxiutzynbojl.supabase.co https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'
```

| Direktif | Nilai & Alasan Teknis |
|---|---|
| `default-src` | `'self'` — default menolak sumber lintas origin yang tidak diizinkan eksplisit. |
| `script-src` | `'self' 'unsafe-inline' https://challenges.cloudflare.com` — **tanpa `'unsafe-eval'`**. `challenges.cloudflare.com` untuk widget Turnstile. **Catatan jujur tentang `'unsafe-inline'`:** Next.js App Router SSG (`generateStaticParams` pada 140 halaman katalog/blog/statis) menyisipkan inline hydration script statis sehingga per-request nonce middleware akan memaksa seluruh halaman statis menjadi dynamic SSR. Oleh karena itu kebijakan ini **tidak** disebut "strict nonce CSP"; mitigasi XSS berlapis diterapkan melalui React escaping default, `rehype-sanitize` pada seluruh Markdown blog, tidak adanya `dangerouslySetInnerHTML` untuk input pengguna, dan larangan `unsafe-eval`. |
| `style-src` | `'self' 'unsafe-inline'` — diperlukan untuk inline style Tailwind/Leaflet/Radix UI. |
| `img-src` | `'self' data: blob: https://xxygmrowmxiutzynbojl.supabase.co https://*.tile.openstreetmap.org https://unpkg.com` — `data:` untuk QR MFA TOTP & inline SVG, `blob:` untuk pratinjau unggahan lokal, Supabase Storage untuk foto produk/blog, OSM/unpkg untuk tile & ikon peta Leaflet. |
| `font-src` | `'self' data:` — font `Plus_Jakarta_Sans` di-self-host otomatis oleh `next/font/google`. |
| `connect-src` | `'self' https://xxygmrowmxiutzynbojl.supabase.co wss://xxygmrowmxiutzynbojl.supabase.co https://challenges.cloudflare.com` — API/Realtime Supabase dan verifikasi Turnstile. |
| `frame-src` | `'self' https://challenges.cloudflare.com` — iframe challenge Cloudflare Turnstile. |
| `frame-ancestors` | `'none'` — mencegah clickjacking (selaras `X-Frame-Options: DENY`). |
| `object-src` | `'none'` — menonaktifkan plugin warisan (`<object>`, `<embed>`). |
| `base-uri` | `'self'` — mencegah injeksi tag `<base>` lintas domain. |
| `form-action` | `'self'` — mencegah pengiriman form ke origin eksternal. |

- **Audit Versi Next.js (1.5):** Versi terpasang `next@15.5.29` adalah **patch terbaru pada seri 15.x** (`npm view next versions` — terakhir `15.5.29`). Tidak dilakukan lonjakan mayor ke `next@16.x` tanpa persetujuan pemilik proyek.

---

## 2. Hasil Audit Keamanan Fase 10A

1. **Unit Test Keamanan (`src/lib/security/__tests__/security.test.ts`):** 8/8 lulus (magic bytes valid & spoofing, Open Redirect 10 payload berbahaya, Turnstile dev-skip / fail-closed / siteverify).
2. **Pemindaian Rahasia (Git History & `.next/static`):**
   - `SUPABASE_SERVICE_ROLE_KEY` di `src/`: **0 temuan**.
   - File `.env`, `.env.local`, `.env.test.local` di seluruh riwayat Git: **0 temuan**.
   - Rahasia server (`WARRANTY_HASH_SALT`, `TURNSTILE_SECRET_KEY`, JWT `service_role`) di `.next/static`: **0 temuan**.
3. **Audit Dependensi Produksi (`npm audit --omit=dev`):**
   - Terdapat 2 temuan (1 moderate, 1 high) yang berasal dari `postcss <=8.5.22` di dalam dependensi internal `next@15.5.29` (`node_modules/next/node_modules/postcss`).
   - **Evaluasi Risiko:** PostCSS hanya dijalankan saat build untuk mengompilasi CSS Tailwind internal (tidak pernah memproses CSS dari input pengguna pada runtime). Perbaikan otomatis membutuhkan peningkatan mayor ke `next@16.5.0` (*breaking change*), sehingga dicatat sebagai agenda pemutakhiran mayor terpisah pasca-peluncuran.
4. **Supabase Security Advisors (`v-com-id` / `xxygmrowmxiutzynbojl`):**
   - **0 ERROR**.
   - 1 `INFO` (`warranty_lookup_attempts` sengaja tanpa policy klien — hanya diakses via RPC `SECURITY DEFINER`).
   - 2 `WARN` `anon` (`check_warranty_by_serial`, `submit_contact_message` — sengaja di-whitelist dengan rate-limit).
   - 54 `WARN` `authenticated` `SECURITY DEFINER` — permukaan RPC terkontrol (seluruh RPC admin memverifikasi `is_admin()` + MFA AAL2; seluruh RPC pelanggan memverifikasi `auth.uid()`).
5. **Pinning Runtime Node.js:** `"engines": { "node": ">=22.0.0 <25.0.0" }` di [package.json](file:///d:/V-com.id/package.json) dan [.nvmrc](file:///d:/V-com.id/.nvmrc) (`22`).

---

## 3. Panduan Konfigurasi Supabase Auth Dashboard (`v-com-id`) Sebelum Launch

Lakukan langkah berikut di **Supabase Dashboard → Project `v-com-id` (`xxygmrowmxiutzynbojl`)**:

1. **Authentication → URL Configuration:**
   - **Site URL:** `https://v-com.id`
   - **Redirect URLs:** tambahkan `https://v-com.id/api/auth/callback` dan `https://www.v-com.id/api/auth/callback`.
2. **Authentication → Providers → Email:**
   - Aktifkan **Confirm email**.
   - Konfigurasikan **Custom SMTP** (mis. Resend / Postmark / AWS SES) agar tidak terkena limit email bawaan Supabase.
3. **Authentication → Sign In / Security:**
   - Atur panjang kata sandi minimum >= 8 karakter + kompleksitas.
   - Aktifkan **Leaked Password Protection** (jika tersedia pada paket langganan).
   - Aktifkan **CAPTCHA Protection (Cloudflare Turnstile)** dan isi Secret Key yang sama dengan environment variable Vercel `TURNSTILE_SECRET_KEY`.
   - Tinjau **Rate Limits** login, signup, dan reset password serta **JWT Expiry** (disarankan 3600 detik / 1 jam dengan refresh token rotation aktif).
4. **MFA Admin:**
   - Promosikan akun admin produksi pertama, login dan daftarkan TOTP hingga sesi `AAL2`, kemudian aktifkan `admin_mfa_required = true` melalui `/admin/keamanan`.
   - Hapus seluruh akun uji E2E (`user.uji@v-com.id`, `admin.uji@v-com.id`, dll.).

---

<!-- DEFINER_TABLE_START -->
## Inventaris Fungsi `SECURITY DEFINER` & Penjelasan Advisors

Dihasilkan otomatis dari `supabase/migrations/*.sql` oleh `node scripts/list-definer-functions.mjs --write`.
Total fungsi non-trigger `SECURITY DEFINER`: **94** (**3** dapat dipanggil `anon`, **73** khusus `authenticated`, **18** khusus `service_role`/internal).

### Penjelasan WARN Supabase Security Advisor

- **`anon_security_definer_function_executable` (3 WARN — DISENGAJA & AMAN):**
  1. `check_warranty_by_serial`: wajib `SECURITY DEFINER` agar pengunjung anonim dapat memeriksa status garansi berdasarkan nomor seri **tanpa** memiliki izin `SELECT` langsung ke tabel `warranties` (melindungi seluruh data seri & pemilik lain). Dilindungi `SET search_path = ''`, pembatasan laju (*rate-limit*) berbasis hash IP (`WARRANTY_HASH_SALT`), validasi panjang, serta respons seragam untuk mencegah enumerasi.
  2. `submit_contact_message`: wajib `SECURITY DEFINER` agar pengunjung anonim dapat mengirim pesan kontak **tanpa** izin baca/tulis bebas ke tabel `contact_messages`. Dilindungi `SET search_path = ''`, validasi panjang & email, serta pembatasan laju berbasis hash IP (ditambah Cloudflare Turnstile di lapisan aplikasi).
  3. `peek_admin_invitation`: wajib `SECURITY DEFINER` agar halaman `/daftar?token=...` di host admin dapat memeriksa kecocokan SHA-256 dari token acak 256-bit (64 hex) dan menampilkan email undangan terkunci **tanpa** membuka izin `SELECT` langsung ke tabel `admin_invitations` dan tanpa memakai `service_role`. Dilindungi `SET search_path = ''`, entropi 256-bit, masa berlaku 24 jam, sekali pakai, dan pembatasan laju berbasis hash IP.
- **`authenticated_security_definer_function_executable` (DISENGAJA & AMAN):**
  Seluruh RPC transaksi pelanggan (`create_order`, `submit_rfq`, `create_service_ticket`, dll.) dan seluruh RPC `admin_*` menggunakan `SECURITY DEFINER` dengan `SET search_path = ''` agar mutasi atomik (stok, nomor urut, log audit, antrean email) berjalan konsisten tanpa membuka hak `INSERT`/`UPDATE`/`DELETE` langsung pada tabel sensitif. Setiap fungsi memverifikasi `auth.uid()` (kepemilikan data) atau `public.is_admin()` (termasuk kewajiban MFA `aal2`).

| Fungsi | Hak EXECUTE | Tujuan | Penjaga Internal |
| --- | --- | --- | --- |
| `add_ticket_note` | authenticated, service_role | Alur tiket servis (add ticket note) | search_path='', auth.uid() |
| `add_ticket_photos` | authenticated, service_role | Alur tiket servis (add ticket photos) | search_path='', auth.uid() |
| `admin_add_internal_note` | authenticated, service_role | Operasi admin: add internal note | search_path='', is_admin(), auth.uid() |
| `admin_adjust_stock` | authenticated, service_role | Operasi admin: adjust stock | search_path='', is_admin(), auth.uid() |
| `admin_anonymize_user` | authenticated, service_role | Operasi admin: anonymize user | search_path='', is_admin() |
| `admin_archive_client_logo` | authenticated, service_role | Operasi admin: archive client logo | search_path='', is_admin() |
| `admin_archive_faq` | authenticated, service_role | Operasi admin: archive faq | search_path='', is_admin() |
| `admin_archive_testimonial` | service_role | Operasi admin: archive testimonial | search_path='', is_admin() |
| `admin_cancel_order` | authenticated, service_role | Operasi admin: cancel order | search_path='', is_admin(), auth.uid() |
| `admin_confirm_city_zone_fees` | authenticated, service_role | Operasi admin: confirm city zone fees | search_path='', is_admin() |
| `admin_confirm_delivery` | authenticated, service_role | Operasi admin: confirm delivery | search_path='', is_admin(), auth.uid() |
| `admin_create_invitation` | authenticated, service_role | Operasi admin: create invitation | search_path='', is_admin(), auth.uid(), aal2, rate-limit |
| `admin_delete_category` | authenticated, service_role | Operasi admin: delete category | search_path='', is_admin() |
| `admin_delete_product` | authenticated, service_role | Operasi admin: delete product | search_path='', is_admin() |
| `admin_export_user_data` | authenticated, service_role | Operasi admin: export user data | search_path='', is_admin() |
| `admin_extend_warranty` | authenticated, service_role | Operasi admin: extend warranty | search_path='', is_admin() |
| `admin_generate_mfa_backup_codes` | authenticated, service_role | Operasi admin: generate mfa backup codes | search_path='', auth.uid(), aal2 |
| `admin_handle_privacy_request` | authenticated, service_role | Operasi admin: handle privacy request | search_path='', is_admin(), auth.uid() |
| `admin_list_orphan_files` | authenticated, service_role | Operasi admin: list orphan files | search_path='', is_admin() |
| `admin_list_users` | authenticated, service_role | Operasi admin: list users | search_path='', is_admin() |
| `admin_mark_refunded` | authenticated, service_role | Operasi admin: mark refunded | search_path='', is_admin(), auth.uid() |
| `admin_moderate_review` | service_role | Operasi admin: moderate review | is_admin(), auth.uid(), aal2 |
| `admin_prelaunch_status` | authenticated, service_role | Operasi admin: prelaunch status | search_path='', is_admin() |
| `admin_propose_estimate` | authenticated, service_role | Operasi admin: propose estimate | search_path='', is_admin(), auth.uid() |
| `admin_purge_demo_data` | authenticated, service_role | Operasi admin: purge demo data | search_path='', is_admin(), aal2 |
| `admin_quote_order_shipping` | authenticated, service_role | Operasi admin: quote order shipping | search_path='', is_admin(), auth.uid() |
| `admin_quote_rfq` | authenticated, service_role | Operasi admin: quote rfq | search_path='', is_admin(), auth.uid() |
| `admin_register_order_warranties` | authenticated, service_role | Operasi admin: register order warranties | search_path='', is_admin() |
| `admin_remove_post` | authenticated, service_role | Operasi admin: remove post | search_path='', is_admin() |
| `admin_reply_ticket` | authenticated, service_role | Operasi admin: reply ticket | search_path='', is_admin(), auth.uid() |
| `admin_report_overview` | authenticated, service_role | Operasi admin: report overview | search_path='', is_admin() |
| `admin_report_service` | authenticated, service_role | Operasi admin: report service | search_path='', is_admin() |
| `admin_report_timeseries` | authenticated, service_role | Operasi admin: report timeseries | search_path='', is_admin() |
| `admin_report_top_products` | authenticated, service_role | Operasi admin: report top products | search_path='', is_admin() |
| `admin_resolve_shipping_appeal` | authenticated, service_role | Operasi admin: resolve shipping appeal | search_path='', is_admin(), auth.uid() |
| `admin_retry_email` | authenticated, service_role | Operasi admin: retry email | search_path='', is_admin() |
| `admin_revoke_invitation` | authenticated, service_role | Operasi admin: revoke invitation | search_path='', is_admin(), auth.uid(), aal2 |
| `admin_set_category_name_en` | authenticated, service_role | Operasi admin: set category name en | search_path='', is_admin() |
| `admin_set_message_status` | authenticated, service_role | Operasi admin: set message status | search_path='', is_admin() |
| `admin_set_product_featured` | authenticated, service_role | Operasi admin: set product featured | search_path='', is_admin() |
| `admin_set_rfq_status` | authenticated, service_role | Operasi admin: set rfq status | search_path='', is_admin() |
| `admin_set_setting` | authenticated, service_role | Operasi admin: set setting | search_path='', is_admin(), auth.uid(), aal2 |
| `admin_set_ticket_status` | authenticated, service_role | Operasi admin: set ticket status | search_path='', is_admin() |
| `admin_set_user_role` | authenticated, service_role | Operasi admin: set user role | search_path='', is_admin(), auth.uid(), aal2 |
| `admin_set_warranty_status` | authenticated, service_role | Operasi admin: set warranty status | search_path='', is_admin() |
| `admin_set_zone_active` | authenticated, service_role | Operasi admin: set zone active | search_path='', is_admin() |
| `admin_update_order_status` | authenticated, service_role | Operasi admin: update order status | search_path='', is_admin() |
| `admin_upsert_category` | authenticated, service_role | Operasi admin: upsert category | search_path='', is_admin() |
| `admin_upsert_client_logo` | authenticated, service_role | Operasi admin: upsert client logo | search_path='', is_admin() |
| `admin_upsert_delivery_zone` | authenticated, service_role | Operasi admin: upsert delivery zone | search_path='', is_admin() |
| `admin_upsert_faq` | authenticated, service_role | Operasi admin: upsert faq | search_path='', is_admin() |
| `admin_upsert_post` | authenticated, service_role | Operasi admin: upsert post | search_path='', is_admin(), auth.uid() |
| `admin_upsert_product` | authenticated, service_role | Operasi admin: upsert product | search_path='', is_admin() |
| `admin_upsert_site_content_block` | authenticated, service_role | Operasi admin: upsert site content block | search_path='', is_admin(), auth.uid() |
| `admin_upsert_testimonial` | service_role | Operasi admin: upsert testimonial | search_path='', is_admin() |
| `admin_verify_mfa_backup_code` | authenticated, service_role | Operasi admin: verify mfa backup code | search_path='', auth.uid(), rate-limit |
| `admin_verify_payment` | authenticated, service_role | Operasi admin: verify payment | search_path='', is_admin(), auth.uid() |
| `bootstrap_first_admin_invitation` | service_role | Bootstrap undangan admin pertama khusus SQL Editor pemilik (di-REVOKE dari seluruh klien) | search_path='', auth.uid() |
| `cancel_order` | authenticated, service_role | Alur pesanan pelanggan (cancel order) | search_path='', auth.uid() |
| `cancel_rfq` | authenticated, service_role | Alur penawaran sewa korporat RFQ (cancel rfq) | search_path='', auth.uid() |
| `cancel_service_ticket` | authenticated, service_role | Alur tiket servis (cancel service ticket) | search_path='', auth.uid() |
| `check_warranty_by_serial` | anon, authenticated, service_role | Cek garansi publik berdasarkan nomor seri + rate-limit hash IP | search_path='', rate-limit |
| `claim_admin_invitation` | authenticated, service_role | Klaim peran admin sekali pakai setelah email terverifikasi + rate-limit + audit log | search_path='', auth.uid(), rate-limit |
| `claim_email_batch` | service_role | Pengelolaan antrean email outbox (claim email batch) | search_path='' |
| `cleanup_old_warranty_lookups` | service_role | Fungsi domain (cleanup old warranty lookups) | search_path='', rate-limit |
| `create_order` | authenticated, service_role | Alur pesanan pelanggan (create order) | search_path='', auth.uid() |
| `create_privacy_request` | authenticated, service_role | Permintaan privasi UU PDP (create privacy request) | search_path='', auth.uid() |
| `create_service_ticket` | authenticated, service_role | Alur tiket servis (create service ticket) | search_path='', auth.uid() |
| `customer_respond_shipping_quote` | authenticated, service_role | Fungsi domain (customer respond shipping quote) | search_path='', auth.uid() |
| `delete_own_review` | service_role | Fungsi domain (delete own review) | auth.uid() |
| `enqueue_email` | service_role | Pengelolaan antrean email outbox (enqueue email) | search_path='', rate-limit |
| `enqueue_staff_emails` | service_role | Pengelolaan antrean email outbox (enqueue staff emails) | search_path='' |
| `enqueue_user_email` | service_role | Pengelolaan antrean email outbox (enqueue user email) | search_path='' |
| `expire_own_stale_orders` | authenticated, service_role | Alur pesanan pelanggan (expire own stale orders) | search_path='', auth.uid() |
| `expire_stale_orders` | service_role | Alur pesanan pelanggan (expire stale orders) | search_path='' |
| `expire_stale_quotes` | service_role | Fungsi domain (expire stale quotes) | search_path='' |
| `get_commerce_public` | authenticated, service_role | Fungsi domain (get commerce public) | search_path='', auth.uid() |
| `get_payment_instructions` | authenticated, service_role | Fungsi domain (get payment instructions) | search_path='', is_admin(), auth.uid() |
| `is_admin` | authenticated, service_role | Helper otorisasi admin (peran admin + cek MFA aal2 bila wajib) | search_path='', is_admin(), auth.uid(), aal2 |
| `link_warranty_to_account` | authenticated, service_role | Fungsi domain (link warranty to account) | search_path='', auth.uid() |
| `list_approved_reviews` | service_role | Fungsi domain (list approved reviews) | internal/service-only |
| `log_admin_action` | service_role | Fungsi domain (log admin action) | search_path='', auth.uid() |
| `mark_email_failed` | service_role | Pengelolaan antrean email outbox (mark email failed) | search_path='' |
| `mark_email_sent` | service_role | Pengelolaan antrean email outbox (mark email sent) | search_path='' |
| `peek_admin_invitation` | anon, authenticated, service_role | Verifikasi token undangan admin 256-bit (SHA-256) + rate-limit hash IP di host admin | search_path='', rate-limit |
| `reconcile_sale_stock` | authenticated, service_role | Fungsi domain (reconcile sale stock) | search_path='', is_admin(), auth.uid() |
| `respond_service_estimate` | authenticated, service_role | Fungsi domain (respond service estimate) | search_path='', auth.uid() |
| `respond_to_quote` | authenticated, service_role | Fungsi domain (respond to quote) | search_path='', auth.uid() |
| `set_delivery_preference` | authenticated, service_role | Fungsi domain (set delivery preference) | search_path='', auth.uid() |
| `set_preferred_locale` | authenticated, service_role | Fungsi domain (set preferred locale) | search_path='', auth.uid() |
| `submit_contact_message` | anon, authenticated, service_role | Kirim pesan kontak publik dengan validasi panjang + rate-limit hash IP | search_path='', rate-limit |
| `submit_payment_proof` | authenticated, service_role | Fungsi domain (submit payment proof) | search_path='', auth.uid() |
| `submit_review` | service_role | Fungsi domain (submit review) | auth.uid(), rate-limit |
| `update_own_review` | service_role | Fungsi domain (update own review) | auth.uid() |
<!-- DEFINER_TABLE_END -->
