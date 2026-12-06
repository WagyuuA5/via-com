# Pull Request — Fase 9B: Manajemen Transaksi Admin (RFQ, Pesanan, Pengantaran & Log Audit)

**Branch:** `feat/phase-9b-admin-transactions` -> `develop` *(belum di-merge; menunggu konfirmasi)*  
**Target Database:** `v-com-id` (`xxygmrowmxiutzynbojl`)

---

## Ringkasan
1. **Perbaikan Audit Pra-9B:** perbaikan policy `app_settings` (`0019b`), guard anti-lockout MFA di DB/Server Action/UI (`0019c`), penyatuan seluruh sumber data kontak/WhatsApp/perusahaan ke `getPublicSiteSettings()`, dan buku besar stok lengkap (`0020_stock_ledger_complete.sql` + `reconcile_sale_stock()`).
2. **Fase 9B (Transaksi Admin):** modul penuh pengelolaan RFQ sewa korporat (penawaran berversi dihitung di server, revisi, cetak penawaran), verifikasi pembayaran transfer manual & pengiriman pesanan B2C (kurir, resi, pembatalan, refund manual, surat jalan), manajemen zona & papan jadwal pengantaran berbasis `delivery_schedule` dinamis, pengaturan `commerce_settings`, log audit tersaring, dan ekspor CSV aman dari formula injection.

---

## Daftar Perubahan

### 1. Database (`supabase/migrations/`)
- `0019b_app_settings_policy_fix.sql`: pisahkan policy tulis admin dari `FOR ALL` menjadi `INSERT`/`UPDATE`/`DELETE` terpisah (`multiple_permissive_policies = 0`).
- `0019c_mfa_lockout_guards.sql`: tolak `admin_set_setting('admin_mfa_required', true)` bila JWT bukan `aal2`.
- `0020_stock_ledger_complete.sql`: catat mutasi `stock_movements` untuk `initial`, `create_order`, `cancel_order`, `expire_stale_orders`, `expire_own_stale_orders`, serta fungsi `reconcile_sale_stock()`.
- `0021_admin_transactions_core.sql`: `internal_notes` (append-only), kolom baru `rfq`/`rfq_events`/`orders`/`orders_events`, pengaturan 9B (`delivery_schedule`, `rfq_quote_validity_days`, `commerce_settings`), RPC `get_payment_instructions`, `get_commerce_public`, `admin_add_internal_note`, `admin_upsert_delivery_zone`, `admin_set_zone_active`, dan `set_delivery_preference` membaca `delivery_schedule`.
- `0022_admin_rfq_orders_rpcs.sql`: `admin_quote_rfq`, `admin_set_rfq_status`, `expire_stale_quotes` + `pg_cron`, `submit_payment_proof` (izinkan unggah ulang saat `failed`), `admin_verify_payment`, `admin_update_order_status`, `admin_cancel_order`, `admin_mark_refunded`, `admin_confirm_delivery`.

### 2. Antarmuka Admin & Pelanggan
- **RFQ:** `/admin/rfq`, `/admin/rfq/[id]`, `/admin/rfq/[id]/penawaran`, dan `/akun/penawaran/[id]/penawaran`.
- **Pesanan:** `/admin/pesanan`, `/admin/pesanan/[id]`, `/admin/pesanan/[id]/surat-jalan`, serta pembaruan sisi pelanggan (`/akun/pesanan/[id]`, `/bayar`, `/invoice`).
- **Pengantaran:** `/admin/pengantaran` (Zona & Papan Jadwal) dan `/admin/pengantaran/cetak` (Daftar Pengiriman Harian tanpa data pembayaran).
- **Sistem:** `/admin/log-audit`, perluasan `/admin/pengaturan`, ekspor CSV aman (`src/features/admin/csv.ts`), dan kartu aktif pada `/admin`.

---

## Cara Uji
1. Jalankan `npm run i18n:check`, `npm run test`, `npm run lint`, `npm run type-check`, `npm run build`.
2. Jalankan seluruh skrip rollback-safe `supabase/tests/rls/01_profiles.sql` s.d. `09_admin_9b.sql` pada `v-com-id` (`xxygmrowmxiutzynbojl`).
3. Uji manual alur RFQ (pelanggan ajukan -> admin buat penawaran v1 -> revisi v2 -> cetak penawaran -> pelanggan terima) dan Pesanan (pelanggan checkout -> unggah bukti -> admin tolak -> pelanggan unggah ulang -> admin setujui -> konfirmasi jadwal -> kirim dengan kurir & resi -> selesai -> cetak surat jalan).
