# Panduan Pengujian V-com.id (`docs/TESTING.md`)

Dokumen ini merangkum cara menjalankan rangkaian tes otomatis pada repositori V-com.id (unit test aplikasi, paritas i18n, dan tes Row Level Security / RPC di database Supabase `v-com-id` ref `xxygmrowmxiutzynbojl`).

---

## 1. Unit Test & Pemeriksaan Paritas i18n

Jalankan di terminal lokal:
```powershell
npm run i18n:check
npm run check:admin
npm run test
npm run lint
npm run type-check
```

- **`npm run check:admin`** ([scripts/check-admin-guards.mjs](file:///d:/V-com.id/scripts/check-admin-guards.mjs)): memindai seluruh berkas rute (`page.tsx`, `layout.tsx`, `route.ts`) di `src/app/(admin)` dan seluruh Server Action di `src/features/admin` untuk memastikan setiap titik masuk memanggil `requireAdmin()` secara langsung (gagal dengan exit code 1 bila ada yang terlewat). Ikut dijalankan otomatis pada `npm run lint`.
  - **Hitungan akurat pasca-9C:** 30 berkas rute (1 `layout.tsx` + 29 `page.tsx`) dan 37 Server Action (`actions.ts`: 9, `actions-9b.ts`: 12, `actions-9c.ts`: 16).
- **`npm run i18n:check`** ([scripts/check-i18n-parity.mjs](file:///d:/V-com.id/scripts/check-i18n-parity.mjs)): memastikan seluruh kunci pesan publik/pelanggan identik antara `src/messages/id.json` dan `src/messages/en.json`.
  - **Pengecualian disengaja:** namespace tingkat atas `admin` dan `adminLayout` dikecualikan dari `i18n:check` karena panel `/admin` dikunci hanya menggunakan Bahasa Indonesia di luar prefix locale.

---

## 2. Rangkaian Tes RLS & RPC (`supabase/tests/rls/`)

Setiap file SQL di dalam `supabase/tests/rls/` bersifat **100% rollback-safe**: seluruh data uji dibuat di dalam blok `DO $$ ... END $$;` dan diakhiri dengan `RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;` sehingga PostgreSQL membatalkan (*rollback*) seluruh transaksi secara otomatis tanpa meninggalkan satu pun baris sampah di database.

### Daftar Skrip Tes RLS
1. `01_profiles.sql` — Isolasi `profiles` & trigger anti-eskalasi `role = 'admin'`.
2. `02_catalog.sql` — Akses baca `anon` pada produk aktif, blokir produk nonaktif, dan blokir tulis non-admin.
3. `03_rfq.sql` — Isolasi `rfq`, blokir pembatalan silang pengguna, dan trigger pelindung status.
4. `04_orders.sql` — Isolasi `orders`, blokir insert langsung tanpa RPC `create_order`, dan blokir pembatalan silang.
5. `05_delivery.sql` — Baca publik `delivery_zones`, isolasi `addresses`, validasi koordinat, dan RPC `set_delivery_preference` (tolak Minggu & silang pengguna).
6. `06_service_warranty.sql` — Isolasi `service_tickets` & `warranties`, blokir insert langsung, dan rate-limit `check_warranty_by_serial`.
7. `07_content.sql` — Blokir artikel `draft`, isolasi `contact_messages` & `privacy_requests`, serta rate-limit `submit_contact_message`.
8. `08_admin_9a.sql` — Guard MFA `is_admin()` (`aal1` vs `aal2`), `admin_audit_logs` & `stock_movements` append-only/no-direct-insert, lockout guard `admin_mfa_required`, storage bucket `product-images`, atomisitas `admin_upsert_product`, `admin_adjust_stock`, dan whitelist `app_settings`.
9. `09_admin_9b.sql` — *(Fase 9B)* Seluruh RPC transaksi admin 9B (`admin_quote_rfq`, `admin_set_rfq_status`, `expire_stale_quotes`, `admin_verify_payment`, `admin_update_order_status`, `admin_cancel_order`, `admin_mark_refunded`, `admin_confirm_delivery`, `admin_upsert_delivery_zone`, `get_payment_instructions`), rekonsiliasi buku besar stok (`reconcile_sale_stock`), jadwal dinamis, MFA AAL2 pada seluruh keluarga RPC 9B, dan alur E2E RFQ & Pesanan.
10. `10_function_privileges.sql` — *(Koreksi pra-9C)* Audit hak `EXECUTE` seluruh fungsi di schema `public` (tidak ada grant `PUBLIC`, whitelist `anon` hanya `check_warranty_by_serial(text,text)` dan `submit_contact_message`, trigger & fungsi internal tidak dapat dieksekusi klien, `reconcile_sale_stock()` menolak non-admin).
11. `11_admin_9c.sql` — *(Fase 9C)* Seluruh RPC operasional 9C: servis (`ticket_events.is_internal`, matriks status, estimasi biaya & persetujuan pelanggan), registrasi garansi atomik & akhir bulan, pesan kontak spam, privasi (ekspor bersih & anonimisasi dry-run/nyata), peran (self/last-admin/MFA/email/aal2), laporan (366 hari & eksklusi batal), blog terjadwal/unpublish, dan blokir MFA `aal1`.

---

## 3. Pengujian E2E Playwright (`tests/e2e/`)

Suite E2E menggunakan `@playwright/test` ([playwright.config.ts](file:///d:/V-com.id/playwright.config.ts)):
- `tests/e2e/admin-access.spec.ts` — uji akses anon, user biasa, admin, dan `/en/admin`.
- `tests/e2e/revalidation.spec.ts` — uji revalidasi runtime `company_profile` dan produk pada build produksi (`next start`) tanpa build ulang.

### Cara Menyiapkan Akun Uji & Menjalankan Playwright
1. **Pengaman Lingkungan (Safety Guard):** [playwright.config.ts](file:///d:/V-com.id/playwright.config.ts) secara default **menolak berjalan** kecuali:
   - `E2E_ALLOW_WRITES=1` (untuk suite yang login / menulis data uji), ATAU `E2E_READ_ONLY=1` (khusus suite baca publik & aksesibilitas `public-flows.spec.ts` / `a11y.spec.ts`), **DAN**
   - `NEXT_PUBLIC_SUPABASE_URL` cocok dengan daftar izin proyek uji (`E2E_ALLOWED_SUPABASE_URLS`, default proyek pengembangan `xxygmrowmxiutzynbojl` atau Supabase lokal).
2. Buat 2 akun uji di Supabase Auth (`v-com-id` / `xxygmrowmxiutzynbojl`): satu ber-role `user` dan satu ber-role `admin`.
   - **Catatan MFA:** `admin_mfa_required = false` **hanya** untuk lingkungan uji/staging non-produksi agar Playwright dapat login admin otomatis. Di produksi, `admin_mfa_required` **WAJIB `true`** dan seluruh akun uji **WAJIB dihapus** sebelum launch (tercatat di [PRELAUNCH_CHECKLIST.md](file:///d:/V-com.id/docs/PRELAUNCH_CHECKLIST.md)).
3. Salin [.env.test.example](file:///d:/V-com.id/.env.test.example) menjadi `.env.test.local` (diabaikan oleh `.gitignore`) dan isi `E2E_ALLOW_WRITES=1`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`.
4. Pasang browser Chromium sekali saja: `npx playwright install chromium`.
5. Jalankan server produksi lokal di terminal 1: `npm run build && npm run start -- -p 3005`.
6. Jalankan suite E2E di terminal 2:
   - Mode baca publik & a11y tanpa akun uji: `$env:E2E_READ_ONLY="1"; npx playwright test tests/e2e/public-flows.spec.ts tests/e2e/a11y.spec.ts`
   - Mode penuh dengan akun uji: `npm run test:e2e`

---

## 4. Replay Migration dari Nol (Lingkungan Lokal / Staging)

Karena mesin pengembangan saat ini tidak memasang Docker maupun Supabase CLI (`docker` & `supabase` tidak tersedia), replay migration dari nol tidak dapat dijalankan secara otomatis di sini dan berstatus **PENDING**. **JANGAN** menjalankan `db reset` pada project live `v-com-id` (`xxygmrowmxiutzynbojl`).

### Prosedur Manual Replay Migration dari Nol
1. Pasang [Docker Desktop](https://www.docker.com/products/docker-desktop/) dan [Supabase CLI](https://supabase.com/docs/guides/cli).
2. Di root repositori, jalankan instance Postgres lokal baru:
   ```powershell
   supabase start
   supabase db reset
   ```
   Perintah `supabase db reset` akan mengeksekusi seluruh 32 file migration di `supabase/migrations/` secara berurutan dari `0001_initial_schema.sql` sampai `0026b_fix_9c_column_names.sql` pada database kosong.
3. Jalankan seluruh skrip tes RLS `supabase/tests/rls/01_profiles.sql` .. `11_admin_9c.sql` terhadap Postgres lokal (`postgresql://postgres:postgres@127.0.0.1:54322/postgres`) dan pastikan seluruh keluaran `RLS_TEST_RESULT` bernilai `"PASS"`.
4. (Alternatif cloud) Buat Supabase project staging sementara yang kosong, tautkan (`supabase link --project-ref <staging-ref>`), jalankan `supabase db push`, lalu verifikasi semua 11 skrip RLS.

### Cara Menjalankan Skrip Tes RLS
1. **Melalui SQL Editor Supabase (`v-com-id` / `xxygmrowmxiutzynbojl`):**
   - Salin isi salah satu file `.sql` ke SQL Editor lalu klik **Run**.
   - Pesan keluaran akan menampilkan `ERROR: P0001: RLS_TEST_RESULT:{"...": "PASS", ...}`. Pastikan seluruh nilai bernilai `"PASS"` (tidak ada `"FAIL"`).
2. **Melalui Supabase MCP (`execute_sql`):**
   - Pastikan parameter `project_id` adalah **`xxygmrowmxiutzynbojl`** (DILARANG menjalankan pada project lain).
   - Kirim isi file SQL dan verifikasi seluruh kunci JSON pada `RLS_TEST_RESULT` bernilai `"PASS"`.

### Cara Menambah Kasus Baru
- Gunakan UUID uji deterministik yang unik di blok `DECLARE`.
- Simulasikan peran menggunakan `PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);` dan `SET LOCAL ROLE authenticated;` (atau `SET LOCAL ROLE anon;`), lalu kembalikan dengan `RESET ROLE;`.
- Akhiri blok dengan `RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;` agar transaksi selalu di-rollback bersih.
