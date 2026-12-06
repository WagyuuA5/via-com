# Pull Request — Fase 9A: Fondasi Admin, Dashboard, Katalog & Pengaturan

**Branch:** `feat/phase-9a-admin-foundation` -> `develop` *(belum di-merge; menunggu konfirmasi)*  
**Target Database:** `v-com-id` (`xxygmrowmxiutzynbojl`)

---

## Ringkasan
Fase 9A membangun fondasi operasional panel `/admin` (terkunci Bahasa Indonesia, di luar prefix locale) beserta kontrol keamanan berlapis (guard server-side `requireAdmin`, dukungan MFA TOTP/AAL2 di level database & UI, audit log *append-only*, serta timeout sesi inaktivitas), dashboard KPI awal, manajemen penuh kategori, produk jual/sewa & stok, serta pengaturan profil situs terpusat yang tersambung ke halaman publik.

---

## Daftar Perubahan

### 1. Database & Keamanan (`supabase/migrations/`)
- `0017_admin_foundation.sql`:
  - Tabel `public.app_settings` + seed awal (`admin_mfa_required = false`, `low_stock_threshold = 3`).
  - Pembaruan `public.is_admin()` agar memeriksa `role = 'admin'` dan (`admin_mfa_required = false` atau JWT `aal = 'aal2'`).
  - Tabel `public.admin_audit_logs` (*append-only* via `trg_prevent_audit_log_mutation`) + helper `public.log_admin_action(...)`.
- `0018_admin_catalog.sql`:
  - Tabel `public.stock_movements` (*append-only* via `trg_prevent_stock_movement_mutation`).
  - RPC `admin_upsert_category`, `admin_delete_category`, `admin_upsert_product(jsonb)` (atomik `products` + `rental_items`), `admin_delete_product`, `admin_adjust_stock`.
  - Pengetatan bucket `product-images` (`5242880` byte, `image/jpeg`, `image/png`, `image/webp`).
- `0019_app_settings.sql`:
  - Seed `company_profile` & `trust_metrics` (public), constraint `app_settings_allowed_keys_chk`, serta RPC `admin_set_setting(p_key, p_value)`.
- `src/types/database.types.ts` diregenerasi dari schema live.

### 2. Fondasi Aplikasi, Guard & Shell Admin
- `next.config.ts`: menambahkan header `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, max-age=0`, dan `X-Frame-Options: DENY` untuk `/admin/:path*`.
- `src/features/admin/{types.ts,errors.ts,guard.ts,schemas.ts,queries.ts,actions.ts}`:
  - `requireAdmin()` (mendukung `allowAal1ForMfaPage` khusus `/admin/keamanan`), validasi Zod, Server Actions dengan `revalidatePath`/`revalidateTag("app-settings")`.
- `src/components/admin/`: `AdminShell`, `PageHeader`, `ConfirmDialog`, `FormSection`, `DataTable`, dan `StatusBadge`.

### 3. Halaman Admin Fase 9A (`src/app/(admin)/admin/`)
- `/admin`: Dashboard KPI (produk aktif, stok rendah, RFQ menunggu, pesanan belum verifikasi, tiket aktif, pesan masuk, permintaan privasi) + widget stok rendah & log audit terbaru.
- `/admin/keamanan`: Pendaftaran, verifikasi, dan pencabutan faktor TOTP MFA + saklar kebijakan `admin_mfa_required`.
- `/admin/kategori`: CRUD kategori produk + guard penghapusan.
- `/admin/produk`, `/admin/produk/baru`, `/admin/produk/[id]`: Pencarian/filter/paginasi katalog, editor produk jual/sewa + spesifikasi dinamis + unggah/hapus foto ke bucket `product-images`.
- `/admin/produk/[id]/stok`: Penyesuaian delta stok jual & sewa dengan alasan wajib dan riwayat `stock_movements`.
- `/admin/pengaturan`: Pengaturan `low_stock_threshold`, `company_profile`, dan `trust_metrics`; tersambung ke `src/lib/public-settings.ts` (`getPublicSiteSettings()` dengan fallback `SITE_CONFIG`) pada `/kontak`, `/tentang`, `UserFooter`, dan `TrustMetricsSection`.

### 4. Pengujian & Dokumentasi
- `supabase/tests/rls/08_admin_9a.sql`: Tes RLS & RPC rollback-safe (G.1–G.8).
- `src/features/admin/__tests__/admin.test.ts`: Unit test skema & error guard admin.
- Pembaruan `docs/DATABASE.md`, `docs/TESTING.md`, `docs/PRELAUNCH_CHECKLIST.md`, `docs/CHANGELOG.md`.

---

## Cara Uji
1. Jalankan pemeriksaan lokal:
   - `npm run i18n:check`
   - `npm run test`
   - `npm run lint`
   - `npm run type-check`
   - `npm run build`
2. Jalankan `supabase/tests/rls/01_profiles.sql` s.d. `08_admin_9a.sql` di SQL Editor Supabase `v-com-id` (`xxygmrowmxiutzynbojl`); pastikan semua kunci JSON bernilai `"PASS"`.
3. Uji manual panel `/admin`:
   - Promosikan user uji menjadi `admin` via SQL, login, lalu akses `/admin`.
   - Uji CRUD kategori, tambah/ubah produk + upload gambar, sesuaikan stok di `/admin/produk/[id]/stok`, ubah profil perusahaan di `/admin/pengaturan` dan cek `/kontak`.
   - Uji pendaftaran TOTP di `/admin/keamanan`, verifikasi hingga `AAL2`, lalu aktifkan `admin_mfa_required = true`.
