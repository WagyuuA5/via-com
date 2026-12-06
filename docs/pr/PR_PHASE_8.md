# PR Fase 8 — Akun Lengkap, Halaman Statis & Legal, Kontak, Blog, SEO & i18n Berprefix

## Ringkasan
Menyelesaikan sisi pengguna publik dan akun V-com sebelum panel admin: routing i18n berprefix (`/` ID & `/en/...` EN dengan `localePrefix: 'as-needed'`, `/admin` tetap ID), dashboard akun & keamanan profil + permintaan privasi UU PDP (`0014_account_privacy.sql`), 5 halaman statis & legal, halaman `/kontak` dengan rate-limit (`0015_contact_messages.sql`), blog markdown aman XSS (`0016_blog.sql`), SEO teknis (`sitemap.xml`, `robots.txt`, `manifest`, dynamic OG images, JSON-LD, `hreflang`), serta halaman galat & loading bermerek.

## Daftar Perubahan
- **i18n Berprefix:** `src/lib/i18n/routing.ts`, `src/lib/i18n/navigation.ts`, `src/middleware.ts`, `src/lib/supabase/middleware.ts`, `src/app/[locale]/`, `scripts/check-i18n-parity.mjs` (`npm run i18n:check`).
- **Akun & Privasi:** `0014_account_privacy.sql` (`profiles.job_title` + constraint panjang, `privacy_requests`, RPC `create_privacy_request`), `src/features/account/`, `/akun`, `/akun/profil`, `/akun/privasi`.
- **Statis & Legal:** `src/features/content/`, `/tentang`, `/syarat-ketentuan`, `/syarat-sewa`, `/kebijakan-privasi`, `/kebijakan-retur-garansi`.
- **Kontak:** `0015_contact_messages.sql` (`contact_messages`, RPC `submit_contact_message`), `src/lib/security/hash.ts`, `src/features/contact/`, `/kontak`.
- **Blog:** `0016_blog.sql` (`posts`, bucket `blog-images`), `supabase/seed/dev/04_blog_demo.sql`, `src/features/blog/` (`SafeMarkdown` + `rehype-sanitize`), `/blog`, `/blog/[slug]`, dynamic OG image.
- **SEO & Error Pages:** `src/features/seo/`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts`, `src/app/opengraph-image.tsx`, `src/app/icon.tsx`, product OG images, `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx`.
- **Dokumentasi:** Update `docs/DATABASE.md`, `docs/PRELAUNCH_CHECKLIST.md`, `docs/CHANGELOG.md`, `src/types/database.types.ts`.

## Cara Uji
1. Uji perpindahan bahasa `/` ↔ `/en` di header (`LocaleSwitcher`) pada halaman katalog, pengantaran, servis, garansi, blog, dan akun; pastikan `/en/admin` diarahkan aman ke `/admin`.
2. Uji `/akun`, `/akun/profil` (ubah profil, ganti password dengan verifikasi password lama, ubah email, keluar semua perangkat), dan `/akun/privasi` (ajukan ekspor/hapus data).
3. Uji `/tentang`, `/syarat-ketentuan`, `/syarat-sewa`, `/kebijakan-privasi`, `/kebijakan-retur-garansi`, `/kontak`, `/blog`, dan `/blog/[slug]`.
4. Uji `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, serta jalankan `npm run i18n:check`, `npm run test`, `npm run lint`, `npm run type-check`, dan `npm run build`.
