# Panduan Pengujian V-com.id (`docs/TESTING.md`)

Dokumen ini merangkum cara menjalankan seluruh rangkaian pengujian otomatis pada repositori V-com.id (unit test, audit guard admin, audit cakupan RPC, paritas i18n, secret scan, tes RLS/RPC database Supabase `v-com-id` ref `xxygmrowmxiutzynbojl`, dan E2E Playwright + aksesibilitas).

---

## 1. Pemeriksaan Statis & Unit Test

Jalankan di terminal lokal:
```powershell
npm run scan:secrets
npm run check:env-names
npm run check:routes
npm run i18n:check
npm run lint
npm run check:rpc
npm run type-check
npm test
```

- **`npm run scan:secrets`** ([scripts/scan-secrets.mjs](../scripts/scan-secrets.mjs)): memindai seluruh berkas terlacak Git untuk mendeteksi rahasia (`service_role` JWT, `sb_secret_`, private key, Resend/age key, file `.env` nyata, serta larangan `SUPABASE_SERVICE_ROLE_KEY` di `src/`, `.github/workflows/`, `vercel.json`, `.env.example`).
- **`npm run check:env-names`** ([scripts/check-env-names.mjs](../scripts/check-env-names.mjs)): memastikan tidak ada kemunculan nama variabel koneksi DB lama yang sudah dihapus — seluruh skrip dan dokumentasi uji konsisten memakai `DATABASE_URL`.
- **`npm run check:routes`** ([scripts/generate-route-inventory.mjs](../scripts/generate-route-inventory.mjs)): memastikan [docs/ROUTE_INVENTORY.md](ROUTE_INVENTORY.md) selalu mutakhir terhadap `src/app` (perbarui lewat `npm run docs:routes`).
- **`npm run check:admin`** ([scripts/check-admin-guards.mjs](../scripts/check-admin-guards.mjs)): memindai seluruh berkas rute di `src/app/(admin)` dan Server Action di `src/features/admin` untuk memastikan `requireAdmin()` selalu dipanggil. Ikut berjalan otomatis di `npm run lint`.
  - **Hitungan akurat (Fase 10C):** **33 berkas rute** (1 `layout.tsx` + 32 `page.tsx`) dan **42 Server Action** (`actions.ts`: 9, `actions-9b.ts`: 12, `actions-9c.ts`: 16, `actions-10b.ts`: 5).
- **`npm run check:rpc`** ([scripts/check-rpc-coverage.mjs](../scripts/check-rpc-coverage.mjs)): memastikan seluruh **60 fungsi client-callable** di schema `public` benar-benar dipanggil oleh tes fungsional di `supabase/tests/rls/` (dengan 12 fungsi internal terdokumentasi di [docs/RPC_COVERAGE.md](RPC_COVERAGE.md)).
- **`npm run i18n:check`** ([scripts/check-i18n-parity.mjs](../scripts/check-i18n-parity.mjs)): memastikan 624 kunci publik/pelanggan identik antara `src/messages/id.json` dan `src/messages/en.json` (mengecualikan namespace khusus admin `admin`, `adminLayout`).
- **`npm test`** (Vitest): menjalankan **18 file tes / 101 kasus** termasuk guard Edge Function (`edge-guards.test.ts`), templat email (`email-templates.test.ts`), dan endpoint `/api/health` (`health.test.ts`).

---

## 2. Rangkaian Tes RLS, RPC & Analisis Statis PL/pgSQL (`supabase/tests/rls/`)

Seluruh **15 skrip** (`01`..`15`, total **205 kasus**) bersifat **100% rollback-safe**: diakhiri `RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;` sehingga PostgreSQL membatalkan transaksi secara otomatis tanpa meninggalkan data uji.

1. `01_profiles.sql` (4 kasus) — Isolasi `profiles` & anti-eskalasi `role = 'admin'`.
2. `02_catalog.sql` (4 kasus) — Baca `anon` produk aktif, blokir nonaktif, blokir tulis non-admin.
3. `03_rfq.sql` (10 kasus) — Isolasi RFQ, blokir tamper status/total/owner, penawaran kedaluwarsa, rate limit 5/24 jam.
4. `04_orders.sql` (15 kasus) — `create_order`, anti-overselling, pelepasan stok kedaluwarsa, `cancel_order`, batas hoarding 20 unit & 5 pesanan, `payment_code` unik, rekonsiliasi stok 0 selisih.
5. `05_delivery.sql` (8 kasus) — Zona publik, validasi koordinat, ongkir independen dari pin, jadwal dinamis & isolasi preferensi.
6. `06_service_warranty.sql` (13 kasus) — Tiket servis, rate limit 5 aktif & 10/24 jam, tautan garansi & klaim E2E, cek garansi publik & batas global 300/10 menit.
7. `07_content.sql` (10 kasus) — Artikel draft/terjadwal tersembunyi, batas laju kontak 5/jam, batas duplikat & 3/24 jam `privacy_requests`.
8. `08_admin_9a.sql` (17 kasus) — MFA `is_admin()` (`aal1` vs `aal2`), `admin_audit_logs` append-only, lockout guard MFA, storage `product-images`, atomisitas `admin_upsert_product`, `admin_adjust_stock`.
9. `09_admin_9b.sql` (12 kasus) — Seluruh RPC transaksi admin 9B (RFQ quote/revisi/expire, verifikasi/tolak/ulang bukti bayar, batal/restock/refund, jadwal libur, zona, `get_payment_instructions`, MFA `aal1` ditolak).
10. `10_function_privileges.sql` (6 kasus) — Audit hak `EXECUTE` seluruh fungsi di `public` (0 grant `PUBLIC`, whitelist `anon` ketat, 0 trigger/internal callable klien).
11. `11_admin_9c.sql` (45 kasus) — Matriks transisi tiket 7x7 (49 pasangan), catatan internal vs publik, estimasi servis, garansi akhir bulan, privasi ekspor & anonimisasi dry-run/nyata, peran, laporan, blog terjadwal.
12. `12_email.sql` (23 kasus) — Outbox email, penerima dari `auth.users`, payload tanpa PII sensitif, idempotensi, rate limit 30/jam, `claim_email_batch`, backoff 5x, `admin_retry_email`, serta 5 uji ketahanan transaksi (`EXCEPTION WHEN OTHERS`).
13. `13_launch_readiness.sql` (13 kasus) — Pemindai berkas yatim (`admin_list_orphan_files`), status pra-peluncuran (`admin_prelaunch_status`), dan pembersihan data demo dry-run/nyata (`admin_purge_demo_data`).
14. `14_plpgsql_lint.sql` (3 kasus) — Analisis statis `plpgsql_check` pada seluruh 68 fungsi reguler + 32 binding trigger PL/pgSQL di `public` (wajib 0 error).
15. `15_rpc_coverage.sql` (22 kasus) — Menutup seluruh 14 fungsi client-callable tersisa termasuk uji lengkap `admin_handle_privacy_request` pasca migration `0031` (semua transisi sah & tidak sah, blokir non-admin & `aal1`, audit log, verifikasi kolom).

Menjalankan lokal via pooler (membutuhkan `.env.test.local` dengan `E2E_ALLOW_WRITES=1` dan `DATABASE_URL` proyek uji):
```powershell
$env:E2E_ALLOW_WRITES="1"; npm run db:test
```

---

## 3. Pengujian E2E Playwright, Aksesibilitas & Uji Asap Dev (`tests/e2e/`)

Pengaman pada [playwright.config.ts](../playwright.config.ts):
- Wajib `E2E_READ_ONLY=1` (suite publik/a11y, mendukung `BASE_URL` untuk URL deploy) atau `E2E_ALLOW_WRITES=1` (hanya `localhost`/`127.0.0.1` + allowlist Supabase uji).
- Seluruh perintah E2E dan build memakai folder build terpisah (`NEXT_DIST_DIR`: `.next-build`, `.next-e2e`, `.next-e2e-host`) lewat `scripts/with-env.mjs`, serta `webServer` terkelola (`scripts/playwright-webserver.mjs`, `reuseExistingServer: false`) yang mematikan seluruh pohon proses anak saat selesai/gagal agar tidak mengganggu `npm run dev` (`.next`). Lihat [docs/DEV.md](DEV.md).
- Uji asap server dev terisolasi (port `3100`, `.next-dev-smoke`, mode jalur + mode dua host):
  ```powershell
  npm run dev:smoke
  ```
- Jalankan suite publik & aksesibilitas mode jalur (`17` kasus, port `3005`, `.next-e2e`, 0 pelanggaran WCAG `serious`/`critical`):
  ```powershell
  $env:PLAYWRIGHT_CHANNEL="chrome"; npm run test:e2e:public
  ```
- Jalankan suite dua host publik + admin (`3` kasus, port `3006`, `.next-e2e-host`):
  ```powershell
  $env:PLAYWRIGHT_CHANNEL="chrome"; npm run test:e2e:two-host
  ```
- Jalankan suite penuh terautentikasi (membutuhkan `.env.test.local`):
  ```powershell
  $env:E2E_ALLOW_WRITES="1"; $env:PLAYWRIGHT_CHANNEL="chrome"; npm run test:e2e
  ```

---

## 4. Replay Migration dari Nol (PENDING Lokal)

Karena Docker dan Supabase CLI belum terpasang di mesin pengembangan lokal, replay migration dari nol (`supabase start && supabase db reset`) untuk seluruh 31 migration (`0001`..`0031`) berstatus **PENDING** dan dijalankan pemilik proyek di lingkungan Docker/staging sebelum rilis produksi. **Jangan** menjalankan `db reset` pada `xxygmrowmxiutzynbojl`.
