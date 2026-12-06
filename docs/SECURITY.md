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
