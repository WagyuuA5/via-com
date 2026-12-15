# Skema Database V-com.id

- **Project Name:** `v-com-id`
- **Project Ref:** `xxygmrowmxiutzynbojl`
- **Region:** `ap-southeast-1`
- **Database Engine:** PostgreSQL 17

> [!IMPORTANT]
> Sebelum menjalankan operasi database atau migration apa pun, pastikan target project ref adalah `xxygmrowmxiutzynbojl` (bukan project lain).

---

## Diagram Relasi (ERD)

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1 (on delete cascade)"
  categories ||--o{ categories : "parent_id"
  categories ||--o{ products : "category_id"
  products ||--o| rental_items : "1:1 sewa"
  profiles ||--o{ rfq : "user_id"
  rfq ||--o{ rfq_items : "rfq_id"
  products ||--o{ rfq_items : "product_id"
  profiles ||--o{ addresses : "user_id"
  profiles ||--o{ orders : "user_id"
  addresses ||--o{ orders : "address_id"
  orders ||--o{ order_items : "order_id"
  products ||--o{ order_items : "product_id"
  profiles ||--o{ service_tickets : "user_id"
  service_tickets ||--o{ ticket_events : "ticket_id"
  profiles ||--o{ ticket_events : "created_by"
  products ||--o{ warranties : "product_id"
  orders ||--o{ warranties : "order_id"
  profiles ||--o{ warranties : "user_id"
```

---

## Daftar Tabel & Fungsi

| Tabel | Deskripsi | Nomor Otomatis / Trigger |
| --- | --- | --- |
| `public.profiles` | Profil user & role (`'user'` \| `'admin'`), terhubung ke `auth.users`. | `on_auth_user_created` (paksa role `'user'`), `prevent_profiles_role_escalation`, `set_profiles_updated_at` |
| `public.categories` | Kategori perangkat (hierarki `parent_id`, slug unik). | `set_categories_updated_at` |
| `public.products` | Katalog produk sewa (B2B) dan jual (B2C), spesifikasi JSONB, index `pg_trgm` pada `name`. | `set_products_updated_at` |
| `public.rental_items` | Stok total/tersedia, harga harian/bulanan, minimal qty & durasi sewa. | `set_rental_items_updated_at` |
| `public.rfq` | Permintaan penawaran sewa korporat (termasuk metadata kontak, NPWP opsional, lampiran `documents`). | `rfq_number` (`RFQ-YYYY-000001`), `trg_enforce_rfq_rate_limit` (maks 5/24 jam), `trg_guard_rfq_mutation`, `trg_log_rfq_status_event`, `set_rfq_updated_at` |
| `public.rfq_items` | Daftar item produk dalam satu RFQ (qty 1..1000, maks 30 item/RFQ). | `trg_enforce_rfq_items_limit`, `set_rfq_items_updated_at` |
| `public.rfq_events` | Log otomatis setiap perubahan status RFQ. | Diisi otomatis oleh `trg_log_rfq_status_event` |
| `public.addresses` | Alamat pengiriman tersimpan milik user. | `set_addresses_updated_at` |
| `public.orders` | Pesanan pembelian laptop/PC (B2C) dengan `expires_at`, `payment_code` (1..999), `payment_proof_path`, `address_snapshot`. | `order_number` (`ORD-YYYY-000001`), `trg_guard_order_mutation`, `trg_log_order_status_event`, `set_orders_updated_at` |
| `public.order_items` | Snapshot nama & harga item saat checkout (tulis hanya lewat RPC/admin). | — |
| `public.orders_events` | Log otomatis setiap perubahan status pesanan. | Diisi otomatis oleh `trg_log_order_status_event` |
| `public.delivery_zones` | Zona pengantaran Jabodetabek (`city`, `district`, tarif dasar, per-km, ETA). | `set_delivery_zones_updated_at` |
| `public.service_tickets` | Tiket permintaan servis perangkat. | `ticket_number` (`SRV-YYYY-000001`), `set_service_tickets_updated_at` |
| `public.ticket_events` | Log progres dan catatan penanganan tiket servis. | — |
| `public.warranties` | Data garansi perangkat per `serial_number` unik. | `set_warranties_updated_at` |

### Fungsi Utama
- `public.is_admin()`: `SECURITY DEFINER`, `SET search_path = ''`, memeriksa apakah `(SELECT auth.uid())` memiliki `role = 'admin'`.
- `public.check_warranty_by_serial(p_serial_number text)`: RPC publik terbatas yang hanya mengembalikan `serial_number`, `status`, `end_date`, dan `is_valid` tanpa data pelanggan.
- `public.cancel_rfq(p_rfq_id uuid, p_note text)`: `SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated` pemilik RFQ untuk membatalkan dari status `submitted` atau `quoted` → `cancelled`.
- `public.respond_to_quote(p_rfq_id uuid, p_accept boolean, p_note text)`: `SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated` pemilik RFQ untuk menerima (`accepted`) atau menolak (`rejected`) penawaran saat status `quoted` dan belum melewati `quote_valid_until`.
- `public.create_order(p_address_id uuid, p_items jsonb, p_note text)`: `SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated`. Mengunci stok (`FOR UPDATE`) dan mengurangi `products.stock_sale` secara atomik, membaca harga dari DB, menghitung ongkir dari `delivery_zones` + `payment_code` (1..999), dan membatasi maks 5 pending sekaligus & 10 order/24 jam.
- `public.cancel_order(p_order_id uuid, p_note text)`: `SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated` pemilik saat `pending` (`unpaid`/`proof_submitted`), mengembalikan `stock_sale`.
- `public.submit_payment_proof(p_order_id uuid, p_path text)`: `SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated` pemilik, validasi prefix `<user_id>/<order_id>/` pada bucket `payment-proofs`.
- `public.expire_stale_orders()` (internal, `EXECUTE` dicabut dari `anon`/`authenticated`) & `public.expire_own_stale_orders()` (lazy expiration per user saat membuka daftar/detail pesanan & dipanggil otomatis di awal `create_order()`). *Catatan keterbatasan lazy expiration:* pesanan kedaluwarsa yang belum diakses kembali baru dilepas stoknya saat ada checkout berikutnya atau saat pemilik membuka daftar pesanan; dapat dijadwalkan rutin via `pg_cron` di produksi.

---

## Ringkasan Kebijakan Row Level Security (RLS)

RLS aktif di **semua 13 tabel** `public` dan `storage.objects`:
- **`profiles`**: `authenticated` hanya membaca/mengubah baris miliknya (kolom `role` dilindungi trigger `prevent_role_escalation()`); `admin` akses penuh.
- **`categories`, `products`, `rental_items`, `delivery_zones`**: `anon` hanya membaca baris aktif (`is_active = true`); `authenticated` membaca aktif atau semua jika `is_admin()`; tulis hanya `admin`.
- **`rfq`, `rfq_items`, `addresses`, `orders`, `order_items`, `service_tickets`, `ticket_events`**: `authenticated` hanya membaca/mengelola data miliknya; `admin` akses penuh.
- **`warranties`**: `authenticated` membaca garansi miliknya; cek publik lewat RPC `check_warranty_by_serial(...)`; tulis hanya `admin`.
- **Storage Buckets**:
  - `product-images`: publik baca, tulis hanya `admin`.
  - `rfq-documents` & `service-photos`: privat, akses per folder `${auth.uid()}/...` atau `admin`.

---

## Cara Membuat Admin Pertama (Manual SQL)

Role `'admin'` **tidak pernah** bisa dibuat melalui form registrasi. Setelah mendaftarkan akun biasa lewat `/register`, promosikan akun tersebut melalui SQL Editor Supabase (role `postgres`):

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'admin@v-com.id' LIMIT 1
);
```

---

## Cara Menjalankan Migration & Seed

1. Pastikan CLI Supabase tertaut ke project `xxygmrowmxiutzynbojl`:
   ```powershell
   npx supabase link --project-ref xxygmrowmxiutzynbojl
   ```
2. Jalankan seluruh migration berurutan dari `supabase/migrations/`:
   ```powershell
   npx supabase db push
   ```
3. Jalankan seed data sesuai lingkungan:
   - **Data wilayah produksi/staging:** `supabase/seed/02_delivery_zones.sql`.
   - **Data demo katalog (KHUSUS development):** `supabase/seed/dev/01_catalog.sql` — jangan gunakan di produksi.
4. Regenerasi tipe TypeScript jika skema berubah:
   ```powershell
   npx supabase gen types typescript --project-id xxygmrowmxiutzynbojl --schema public > src/types/database.types.ts
   ```

---

## Catatan Keamanan Lanjutan

1. **Perlindungan `check_warranty_by_serial(p_serial_number text)`:**
   - Fungsi RPC ini sengaja dapat dipanggil secara publik oleh `anon` dan `authenticated` dengan `SECURITY DEFINER`, tetapi hanya mengembalikan `serial_number`, `status`, `end_date`, dan `is_valid` (tanpa data pelanggan).
   - Pada **Fase 7 (Servis & Garansi)**, endpoint/action pengecekan garansi wajib menambahkan **rate limiting** (misal per IP/session) serta validasi format nomor seri untuk mencegah *serial enumeration* atau *scraping* massal.
2. **Pengaturan Auth Manual di Supabase Dashboard (`v-com-id`):**
   - **Authentication → URL Configuration → Site URL:** set ke URL aplikasi (misal `http://localhost:3000` saat development, dan domain produksi `https://v-com.id` saat rilis).
   - **Authentication → URL Configuration → Redirect URLs:** daftarkan `http://localhost:3000/api/auth/callback` dan `https://v-com.id/api/auth/callback`.
   - **Authentication → Providers → Email:** pastikan **Confirm email** aktif di produksi, serta konfigurasi **SMTP** kustom (atau Resend/Postmark) sebelum peluncuran agar pengiriman email verifikasi dan reset password tidak terkena batas rate-limit bawaan Supabase.
3. **Hardening Pesanan & Penjadwalan Kedaluwarsa (`0011b_orders_hardening.sql`):**
   - `create_order` memanggil `expire_stale_orders()` secara global sebelum cek batas dan stok agar pesanan kedaluwarsa milik siapa pun langsung melepas stok.
   - Ekstensi `pg_cron` (v1.6.4) aktif di project `v-com-id` dengan job `vcom_expire_stale_orders` berjalan setiap 15 menit (`*/15 * * * *`) untuk mengeksekusi `SELECT public.expire_stale_orders();`.
   - Batas penimbunan: total unit pada seluruh pesanan `'pending'` per pengguna maksimal 20 unit (selain batas 5 pesanan pending dan 10 pesanan/24 jam).
   - `payment_code` (1..999) dijamin tidak bentrok antar pesanan terbuka (`pending` + `unpaid`/`proof_submitted`) yang memiliki total dasar (`subtotal + shipping_fee`) yang sama menggunakan `pg_advisory_xact_lock`.
4. **Pengantaran Jabodetabek, Koordinat & Preferensi Jadwal (`0012_delivery_geo_schedule.sql`):**
   - `delivery_zones`: menambahkan `latitude`, `longitude` (koordinat perkiraan pusat kecamatan untuk penanda peta), dan `display_label`.
   - `addresses`: menambahkan constraint rentang koordinat (`-90..90`, `-180..180`), pasangan non-null, serta kolom `is_pin_outside_jabodetabek` yang dihitung otomatis oleh trigger `trg_compute_address_pin_outside_flag` (bounding box kasar `-6.9..-5.9`, `106.3..107.4`). Pin koordinat hanya bantuan visual untuk kurir dan **tidak** memengaruhi ongkos kirim.
   - `orders`: menambahkan `preferred_delivery_date` dan `preferred_delivery_window` (`pagi` | `siang` | `sore`).
   - RPC `set_delivery_preference(p_order_id, p_date, p_window)` (`SECURITY DEFINER`, `SET search_path = ''`, khusus `authenticated`) memvalidasi kepemilikan, status pesanan belum dikirim/ditutup, rentang tanggal (`H+eta_days_min` s.d. `H+30` waktu Asia/Jakarta), menolak hari Minggu, serta mencatat log di `orders_events`.
5. **Servis & Garansi (`0013_service_warranty_workflow.sql`):**
   - **Alur status tiket (`ticket_status`):** `open` → `diagnosing` → `waiting_parts` → `repairing` → `done` → `closed` (atau `cancelled` dari `open` oleh pemilik). Setiap perubahan status dicatat otomatis ke `ticket_events` oleh `trg_log_ticket_status_event`.
   - **Hardening & Trigger Guard:** User biasa diblokir menulis langsung ke `service_tickets`/`ticket_events` (RLS `is_admin()` + `trg_guard_ticket_mutation`). Semua mutasi user wajib melalui RPC `SECURITY DEFINER` (`SET search_path = ''`, khusus `authenticated`): `create_service_ticket()`, `add_ticket_photos()`, `add_ticket_note()`, `cancel_service_ticket()`, `link_warranty_to_account()`.
   - **Batas laju tiket:** maks 5 tiket `open` sekaligus, maks 10 tiket baru per 24 jam, maks 20 catatan pelanggan per tiket, maks 4 foto (`service-photos` privat, maks 5 MB, JPG/PNG/WEBP).
   - **Desain batas laju cek garansi publik:** `check_warranty_by_serial(p_serial, p_client_hash)` mencatat percobaan pada `warranty_lookup_attempts` (RLS ketat tanpa policy klien; dibersihkan otomatis tiap 15 menit via `pg_cron` `vcom_cleanup_warranty_lookups`). Batas: 10 pencarian/hash/10 menit & 300 pencarian global/10 menit. `p_client_hash` dihitung di server (Server Action) memakai HMAC-SHA256 dari IP + `WARRANTY_HASH_SALT` (wajib ≥ 32 karakter di produksi, buat via `openssl rand -hex 32`).
   - **Trade-off batas laju garansi:** pemanggilan RPC langsung oleh penyerang dapat memalsukan `p_client_hash`, sehingga batas global (300/10 menit) menjadi pengaman akhir. Konsekuensinya, penyerang yang menghabiskan kuota global dapat membuat pelanggan sah sementara menerima pesan *"terlalu banyak permintaan"*. Mitigasi lanjutan berupa tantangan bot (mis. Cloudflare Turnstile) dicatat sebagai opsional di Fase 10.
6. **Akun Privasi, Kontak Publik & Blog (`0014_account_privacy.sql`, `0015_contact_messages.sql`, `0016_blog.sql`):**
   - `privacy_requests`: menyimpan permintaan ekspor/penghapusan data pribadi (`export` | `delete`, status `open` | `in_review` | `done` | `rejected`). User hanya bisa membaca miliknya dan mengajukan lewat RPC `create_privacy_request(p_type, p_note)` (maks 3/24 jam, 1 terbuka per tipe). Penanganan oleh admin di Fase 9.
   - `contact_messages`: RLS ketat hanya admin; publik mengirim lewat RPC `submit_contact_message(...)` (batas 5 pesan/hash/jam & 100 global/jam, hash IP dihitung server-side). Trade-off batas global sama dengan cek garansi (mitigasi lanjutan = Turnstile di Fase 10).
   - `posts` & bucket `blog-images`: publik hanya membaca `status = 'published' AND published_at <= now()`; tulis/kelola khusus `admin`. Seed demo artikel ada di `supabase/seed/dev/04_blog_demo.sql`.
7. **Fondasi Admin, Katalog Admin, Audit Log & Pengaturan (`0017_admin_foundation.sql`, `0018_admin_catalog.sql`, `0019_app_settings.sql`):**
   - **Logika `public.is_admin()` dengan dukungan MFA (`0017`):** memeriksa `profiles.role = 'admin'` DAN (`app_settings.admin_mfa_required = false` ATAU `auth.jwt() ->> 'aal' = 'aal2'`). Total **69 policy** pada **21 tabel** publik mengandalkan `public.is_admin()`.
   - **`public.admin_audit_logs` (`0017`):** bersifat *append-only* yang dijaga oleh trigger `trg_prevent_audit_log_mutation` (`UPDATE`/`DELETE` ditolak bahkan untuk `postgres`). Dicatat via `public.log_admin_action(...)`.
   - **Katalog & Stok Admin (`0018`):** `public.stock_movements` (append-only, dijaga `trg_prevent_stock_movement_mutation`), RPC `admin_upsert_category`, `admin_delete_category` (menolak bila masih ada produk/sub-kategori), `admin_upsert_product(jsonb)` (transaksional `products` + `rental_items`), `admin_delete_product` (menolak bila direferensikan `order_items`/`rfq_items`), `admin_adjust_stock`, serta pengetatan bucket `product-images` (`5242880` byte, JPG/PNG/WEBP).
   - **Pengaturan Terpusat (`0019`):** `public.app_settings` dibatasi `app_settings_allowed_keys_chk` ke `admin_mfa_required`, `low_stock_threshold`, `company_profile`, `trust_metrics`. Publik (`anon`/`authenticated`) hanya membaca baris `is_public = true`; mutasi wajib via `admin_set_setting(p_key, p_value)`.
   - **Urutan aman pembuatan admin pertama & aktivasi MFA (`0019c_mfa_lockout_guards.sql`):**
     1. Buat akun biasa via `/register` atau Supabase Auth Dashboard, lalu promosikan lewat SQL Editor: `UPDATE public.profiles SET role = 'admin' WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@v-com.id' LIMIT 1);`.
     2. Login sebagai admin tersebut ke `/admin/keamanan` (saat `admin_mfa_required` masih `false`), daftarkan faktor TOTP (MFA), dan pastikan sesi naik ke `AAL2`.
     3. Setelah minimal satu admin aktif berstatus `AAL2`, baru ubah `admin_mfa_required` menjadi `true` dari `/admin/keamanan`. `admin_set_setting('admin_mfa_required', true)` akan ditolak database bila sesi belum `AAL2`, dan pencabutan faktor TOTP terakhir ditolak di UI & server selama `admin_mfa_required = true`.
   - **Prosedur pemulihan darurat MFA (jika semua admin kehilangan perangkat authenticator):**
     1. Buka **Supabase Dashboard → SQL Editor** pada project `v-com-id` (`xxygmrowmxiutzynbojl`).
     2. Reset sakelar kewajiban MFA ke `false`:
        ```sql
        UPDATE public.app_settings SET value = 'false'::jsonb, updated_at = now() WHERE key = 'admin_mfa_required';
        ```
     3. Admin dapat login ulang ke `/admin/keamanan` dengan sesi `AAL1`, menghapus faktor TOTP lama yang hilang, mendaftarkan authenticator baru hingga `AAL2`, lalu mengaktifkan kembali `admin_mfa_required = true`.
8. **Transaksi Admin Fase 9B — RFQ, Pesanan, Pengantaran & Buku Besar Stok (`0020`, `0021`, `0022`):**
   - **Buku besar stok (`0020_stock_ledger_complete.sql`):** setiap perubahan `products.stock_sale` dicatat ke `stock_movements` (`initial`, `order:<order_number>`, `cancel:<order_number>`, `expire:<order_number>`, `admin_cancel:<order_number>`, dan penyesuaian admin); fungsi `public.reconcile_sale_stock()` memverifikasi `diff = 0`.
   - **Tabel `internal_notes` (`0021`):** append-only khusus admin (`trg_prevent_internal_note_mutation`), ditulis lewat `admin_add_internal_note(p_entity_type, p_entity_id, p_note)`.
   - **Pengaturan non-publik 9B (`0021`):** `delivery_schedule` (sumber tunggal hari layanan ISO 1–7, jendela waktu, `max_advance_days`, `holidays` untuk `set_delivery_preference` dan `admin_confirm_delivery`), `rfq_quote_validity_days` (default 14 hari), dan `commerce_settings` (`bank_accounts`, `invoice_seller`, `prices_include_tax`, `return_policy_summary`). Akses pelanggan lewat RPC `get_payment_instructions(p_order_id)` (khusus pemilik pesanan `pending`) dan `get_commerce_public()` (`authenticated`).
   - **Matriks Transisi RFQ (`0022`):**
     - `submitted` → `quoted` (via `admin_quote_rfq`), `rejected`, `cancelled`
     - `quoted` → `negotiating`, `cancelled`, `expired` (atau `accepted`/`rejected` oleh pemohon via `respond_to_quote`, atau `expired` otomatis via `pg_cron` `vcom_expire_stale_quotes` tiap jam)
     - `negotiating` → `quoted` (revisi menaikkan `quote_version` & menyimpan snapshot JSONB di `rfq_events.metadata`), `rejected`, `cancelled`
     - `accepted`, `rejected`, `cancelled`, `expired` = status akhir.
     - **Satuan harga RFQ:** `rfq_items.unit_price_quoted` adalah **IDR per unit per hari**; `quoted_total` dihitung di server = `SUM(ROUND(unit_price_quoted * quantity * duration_days, 0)) + SUM(adjustments.amount)`.
   - **Matriks Transisi Pesanan (`0022`):**
     - `pending` (`proof_submitted`) → `admin_verify_payment(approve=true)` → `processing` (`paid`); `approve=false` → tetap `pending` (`failed`, pelanggan boleh unggah ulang via `submit_payment_proof`). Aturan nominal: `p_received_amount < total` ditolak; `p_received_amount > total` ditolak kecuali `p_note` ≥ 5 karakter menjelaskan selisih.
     - `processing` → `shipped` (wajib kurir & resi, atau `"Kurir Internal"` dengan catatan) → `delivered` (via `admin_update_order_status`).
     - Pembatalan admin (`admin_cancel_order`): hanya sebelum `shipped`, mengembalikan stok + catat `stock_movements`; bila sudah `paid`, penandaan `refunded` wajib melalui langkah terpisah `admin_mark_refunded(p_order_id, p_amount, p_note)`.
   - **Daftar RPC Admin 9B (`SECURITY DEFINER`, `is_admin()`, audit log):** `admin_add_internal_note`, `admin_upsert_delivery_zone`, `admin_set_zone_active`, `admin_quote_rfq`, `admin_set_rfq_status`, `admin_verify_payment`, `admin_update_order_status`, `admin_cancel_order`, `admin_mark_refunded`, `admin_confirm_delivery`.



---

## Fase 9C — Operasional Admin (Servis, Garansi, Pesan, Privasi, Blog, Pengguna, Laporan)

- **Migration:** `0023_admin_operations_core.sql`, `0024_admin_service_warranty_msg_rpcs.sql`, `0025_admin_blog_users_reports.sql`, `0026_admin_privacy_and_post_remove.sql`, `0026b_fix_9c_column_names.sql`.
- **Peran:** Tetap hanya `'user'` dan `'admin'`. Peran staf terbatas (mis. teknisi, keuangan) dicatat sebagai pengembangan masa depan.
- **Keterbatasan Anonimisasi Tanpa `SUPABASE_SERVICE_ROLE_KEY`:** `admin_anonymize_user` membersihkan PII pada `profiles`, `addresses`, `orders.address_snapshot` (disisakan tingkat kota/provinsi agar catatan keuangan tetap sah), `service_tickets`, `rfq`, dan mengembalikan path storage untuk dihapus oleh Server Action. Pencabutan login / pengubahan email pada `auth.users` **tidak** dilakukan dari kode aplikasi agar tidak memerlukan `service_role` key; untuk pra-launch perlu keputusan apakah dijalankan lewat prosedur manual Supabase Auth Dashboard atau Edge Function terisolasi (Fase 10).
- **Penjadwalan Blog:** Policy publik `posts` memfilter `status = 'published' AND published_at <= now()`. Setiap penyimpanan/hapus lewat CMS memanggil `revalidatePath` untuk `/id/blog`, `/en/blog`, halaman detail, dan `/sitemap.xml`. Untuk artikel terjadwal di masa depan, halaman daftar/detail blog dapat direvalidasi otomatis melalui ISR `revalidate` periodik atau klik simpan ulang saat waktu terbit tiba.

## Migration Fase 11 (WhatsApp & Konten Situs)

| Migration | Isi |
| --- | --- |
| `0032_whatsapp_setting.sql` | Memperluas `app_settings_allowed_keys_chk` & `admin_set_setting` dengan kunci publik `whatsapp_contacts` serta seed awal Admin 1 & Admin 2. |
| `0033_site_content_tables.sql` | Membuat tabel `site_content_blocks` (whitelist kunci `home_hero`, `announcement_bar`), `faqs`, `client_logos`, `testimonials` (constraint `consent_confirmed = true` untuk `is_active = true`), kolom `products.is_featured` & `products.featured_order`, serta bucket publik `site-assets` (PNG/JPG/WebP, maks 2 MB, SVG ditolak). |
| `0034_site_content_rpcs.sql` | Menambahkan 8 RPC `SECURITY DEFINER` (`SET search_path = ''`, `is_admin()`, audit log): `admin_upsert_site_content_block`, `admin_upsert_faq`, `admin_archive_faq`, `admin_upsert_client_logo`, `admin_archive_client_logo`, `admin_upsert_testimonial`, `admin_archive_testimonial`, `admin_set_product_featured`. |
| `0034d_fix_anon_select_policies.sql` | Memisahkan policy `SELECT` `TO anon` (hanya baris aktif tanpa `is_admin()`) dan `TO authenticated` agar peran `anon` tidak terkena `42501 permission denied for function is_admin`. |

Cakupan tes RLS tambahan: `supabase/tests/rls/16_site_content.sql` (16 asersi rollback-safe: baca anon hanya baris aktif/consent, tolak tulis non-admin, consent wajib, whitelist kunci, urutan & arsip, audit log, tolak MFA `aal1`).

### Riwayat Perbaikan Migration (`0034` sampai `0034d`)

1. **`0034_site_content_rpcs.sql`** (diterapkan ke Supabase sebagai rangkaian `0034a_content_block_and_featured_rpcs`, `0034b_upsert_rpcs`, `0034c_content_archive_rpcs`):
   - Menambahkan 8 RPC `SECURITY DEFINER` (`SET search_path = ''`, cek `public.is_admin()`, audit log) dan kolom soft-delete `archived_at` pada `faqs`, `client_logos`, serta `testimonials` agar operasi hapus admin bersifat non-destruktif dan ramah audit.
2. **`0034d_fix_anon_select_policies.sql`**:
   - **Akar masalah:** Pada `0033`, policy `SELECT` pada `site_content_blocks`, `faqs`, `client_logos`, dan `testimonials` ditulis untuk `TO anon, authenticated` dengan klausa `OR public.is_admin()`. Karena hak `EXECUTE` pada `public.is_admin()` dicabut dari peran `anon`, kueri publik anonim gagal dengan `42501: permission denied for function is_admin`.
   - **Perbaikan:** Policy `SELECT` dipisahkan secara eksplisit — policy `TO anon` hanya mengevaluasi kondisi publik (`is_active = true`, `archived_at IS NULL`, `consent_confirmed = true`) tanpa memanggil `is_admin()`, sedangkan policy `TO authenticated` membolehkan admin melihat seluruh baris.
   - **Keadaan akhir:** `16_site_content.sql` lulus **16/16** asersi, `plpgsql_check` 0 error, Performance Advisor 0 WARN/0 ERROR, Security Advisor 0 ERROR.
3. **Replay Migration dari Nol (Status: PENDING — Docker belum tersedia lokal):**
   - Wajib dijalankan di lingkungan staging/CI yang memiliki Docker & Supabase CLI sebelum go-live:
     ```bash
     supabase start
     supabase db reset --local
     DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run db:test
     ```
