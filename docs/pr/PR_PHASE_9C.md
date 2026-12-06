# PR: Fase 9C — Admin Operasional (Servis, Garansi, Pesan, Privasi, Blog CMS, Pengguna, Laporan) + Koreksi Audit 9B

**Branch:** `feat/phase-9c-admin-operations` → *(belum di-merge ke `develop`/`main`)*
**Project Supabase:** `v-com-id` (`xxygmrowmxiutzynbojl`)

## Ringkasan
1. **Bagian 1 — Koreksi Audit 9B (`chore: audit corrections before 9C`):**
   - Pemeriksa otomatis `scripts/check-admin-guards.mjs` (`npm run check:admin`, ikut di `npm run lint`) + 6 unit test Vitest.
   - Suite E2E Playwright (`playwright.config.ts`, `tests/e2e/admin-access.spec.ts`, `tests/e2e/revalidation.spec.ts`, `.env.test.example`).
   - Pendalaman regresi RLS rollback-safe (`03_rfq`..`09_admin_9b`) + `10_function_privileges.sql`.
   - Migration `0022b_function_privileges.sql` (hardening hak `EXECUTE`) dan `0022c_fk_indexes.sql` (2 indeks FK yang sebelumnya `INFO` di advisor).
2. **Bagian 2 — Fase 9C (Operasional Admin):**
   - Migration `0023_admin_operations_core.sql`, `0024_admin_service_warranty_msg_rpcs.sql`, `0025_admin_blog_users_reports.sql`, `0026_admin_privacy_and_post_remove.sql`, `0026b_fix_9c_column_names.sql`.
   - Modul admin lengkap: `/admin/servis` (+ detail & cetak tanda terima), `/admin/garansi` (+ registrasi atomik dari pesanan `delivered`), `/admin/pesan` (filter non-spam bawaan), `/admin/privasi` (ekspor JSON bersih & anonimisasi dry-run + frasa konfirmasi), `/admin/blog` (CMS markdown dengan `rehype-sanitize` yang sama dengan publik, upload ke `blog-images`, penjadwalan & revalidasi), `/admin/pengguna` (ubah peran wajib `aal2` + MFA & email terverifikasi), `/admin/laporan` (grafik SVG ringan tanpa pustaka chart berat + ekspor CSV aman).
   - Sinkronisasi pelanggan: kartu persetujuan/penolakan estimasi biaya servis di `/akun/servis/[id]` dan pemisahan catatan internal `ticket_events.is_internal`.
   - Dashboard & sidebar admin mengaktifkan seluruh modul 9C (tanpa label "Segera").

## Verifikasi
- `npm run check:admin`: 30 berkas rute (1 layout + 29 page) + 37 Server Action terlindungi `requireAdmin()`.
- `supabase/tests/rls/10_function_privileges.sql`: 6/6 `PASS`.
- `supabase/tests/rls/11_admin_9c.sql`: 11/11 `PASS`.
- Vitest, `i18n:check`, `eslint`, `tsc --noEmit`, `next build`: semua lulus.
- Playwright E2E terautentikasi: **PENDING** menunggu pembuatan akun uji & pengisian `.env.test.local` (prosedur lengkap di `docs/TESTING.md`).
