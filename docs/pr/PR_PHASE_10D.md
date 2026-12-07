# PR Summary — Phase 10D: Admin Host Separation & 10C Audit Corrections

- **Branch**: `feat/phase-10d-admin-host` (branched from `feat/phase-10c-release-readiness`)
- **Target**: `develop` (sesuai urutan `docs/MERGE_PLAN.md`, belum digabung)

## Perubahan Utama

### Bagian 1 — Koreksi Kecil 10C (`db5a952`)
- `scripts/check-rpc-coverage.mjs` kini menurunkan daftar fungsi client-callable langsung dari replay berurutan `supabase/migrations/*.sql` (`CREATE`/`DROP`/`GRANT`/`REVOKE`), diuji oleh `src/lib/security/__tests__/rpc-coverage.test.ts` (4/4 PASS, cocok 60/60 dengan `docs/RPC_COVERAGE.md`).
- `docs/FINAL_AUDIT.md` menambahkan baris jujur untuk target Lighthouse mobile >= 90 (`PENDING`) dan Dark mode opsional (`Ditunda`).

### Bagian 2 — Fase 10D: Pemisahan URL Admin
- **Surface & Header Per Host**: `src/lib/surface.ts`, `src/lib/security-headers.ts`, fail-fast `ADMIN_HOST` di produksi (`src/lib/env.ts`), `serverActions.allowedOrigins`, dan cookie Supabase **host-only** (tanpa atribut `Domain`).
- **Middleware Dua Host**: `src/middleware.ts` membaca hanya header `Host` (bukan `x-forwarded-host`), melakukan rewrite internal `/` -> `/admin`, 308 `/admin/x` -> `/x`, 404 rute publik di host admin, dan 404 seluruh varian `/admin` (`/en/admin`, `/ADMIN`, `//admin`, `/%61dmin`, `/admin-auth`) di host publik/asing pada mode host; mode path tetap berjalan saat `ADMIN_HOST` kosong.
- **Autentikasi Admin Khusus**: `src/app/(admin-auth)/admin-auth/{login,lupa-password,reset-password}`, `src/app/api/auth/admin-callback`, dan `src/features/auth/admin-actions.ts` ("V-com Admin", tanpa Daftar/bahasa, Turnstile, `signOut()` + log tanpa PII untuk non-admin).
- **Refaktor Tautan & Edge Functions**: Seluruh 180 referensi `"/admin"` di kode UI/action direfaktor ke `adminPath()`/`useAdminPath()`/`revalidateAdminPath()`; tautan admin dihapus dari footer, halaman `/akun`, dan `robots.txt` publik; `admin-user-actions` CORS & email staf memakai `ADMIN_URL`.
- **Pengujian & Dokumentasi**: 15 unit test `surface.test.ts`, 17 matriks middleware `middleware.test.ts`, E2E dua host (`tests/e2e/admin-host.spec.ts`), `scripts/check-deployed.mjs --admin-url`, serta pembaruan seluruh dokumen operasional, keamanan, dan peluncuran.
