# PR Summary — Fase 10B: Email Transaksional, Fungsi Edge, Berkas Yatim, Kesiapan Launch + Koreksi Audit 10A

- **Branch:** `feat/phase-10b-email-ops` (dari `feat/phase-10a-quality-security`)
- **Target Supabase Project:** `v-com-id` (`xxygmrowmxiutzynbojl`) — 4 migration baru (`0027`, `0028`, `0029`, `0029b`), total 36 migration 1:1.
- **Batasan Ruang Lingkup:** Hanya Bagian 1 (koreksi 10A) & Fase 10B. **Tidak menyentuh Fase 10C** (CI, backup, health check, README akhir, audit akhir, rencana merge).

## Ringkasan Perubahan
1. **Koreksi Audit 10A (`a453da0`, `dfa5c05`):**
   - Pelari tes RLS nyata `scripts/run-rls-tests.mjs` (`npm run db:test` + `db:test:list`).
   - Eksekusi seluruh 11 skrip RLS pra-10B pada `xxygmrowmxiutzynbojl` (**144/144 PASS**).
   - Perluasan E2E publik & WCAG 2.2 AA (`tests/e2e/public-flows.spec.ts` & `a11y.spec.ts`): **16/16 PASS** (29 rute ID/EN + 404 + keadaan interaktif = 0 serious/critical; perbaikan `hreflang` `/sewa` & `/beli`).
   - Dokumentasi [ACCESSIBILITY.md](file:///d:/V-com.id/docs/ACCESSIBILITY.md), rincian CSP & konfirmasi `next@15.5.29` di [SECURITY.md](file:///d:/V-com.id/docs/SECURITY.md), tabel PageSpeed di [PERFORMANCE.md](file:///d:/V-com.id/docs/PERFORMANCE.md).
2. **10B-A Email Transaksional:**
   - `0027_email_outbox.sql`, Edge Function `send-emails` (deployed `ACTIVE` di `xxygmrowmxiutzynbojl`, 401 tanpa `x-cron-secret`), 20 templat ID/EN + `npm run email:preview`, 4 templat Auth HTML (`docs/email/auth-templates/`), halaman `/admin/email`, dan `12_email.sql` (**18/18 PASS**).
3. **10B-B Finalisasi Anonimisasi Auth:**
   - Edge Function `admin-user-actions` (deployed `ACTIVE` di `xxygmrowmxiutzynbojl`, `verify_jwt: true`, wajib `is_admin()` + `aal2`, 401 tanpa JWT) + tombol **"Selesaikan anonimisasi akun"** di `/admin/privasi`.
4. **10B-C Berkas Yatim:**
   - `0028_orphan_files.sql` + `0029b_fix_orphan_posts_columns.sql` (`admin_list_orphan_files` mencakup gambar inline Markdown `posts.content_md`), halaman `/admin/sistem/berkas`.
5. **10B-D Pembersihan Data Demo & Kesiapan Launch:**
   - `0029_launch_readiness.sql` (`is_demo`, `admin_purge_demo_data`, `admin_prelaunch_status`), halaman `/admin/peluncuran`, lencana di `/admin`, CLI `npm run check:prelaunch`, `13_launch_readiness.sql` (**13/13 PASS**), dan [OPERATIONS.md](file:///d:/V-com.id/docs/OPERATIONS.md).

## Daftar Item PENDING (Menunggu Pemilik Proyek)
1. Pengisian `.env.test.local` (akun uji `user` & `admin` + `DATABASE_URL`) untuk E2E terautentikasi, uji langsung `admin-user-actions` dengan JWT `aal2`, dan `npm run db:test` via pooler.
2. Pengisian secrets Edge Function (`RESEND_API_KEY`, `EMAIL_CRON_SECRET`, `EMAIL_FROM`, `SITE_URL`), Vault `email_cron_secret`, dan aktivasi jadwal `pg_cron` `vcom_send_emails` ([OPERATIONS.md](file:///d:/V-com.id/docs/OPERATIONS.md)).
3. Konfigurasi Resend Custom SMTP + penempelan 4 templat Auth HTML di Supabase Dashboard + DNS SPF/DKIM/DMARC untuk `v-com.id`.
4. Pengisian `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` di Vercel + Supabase Auth Dashboard.
5. Pengisian skor PageSpeed Insights Mobile (3x median) pada URL deployment Vercel di [PERFORMANCE.md](file:///d:/V-com.id/docs/PERFORMANCE.md).
