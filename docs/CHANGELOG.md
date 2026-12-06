# Changelog V-com.id

## Fase 9B — Manajemen Transaksi Admin (RFQ, Pesanan, Pengantaran & Log Audit) + Perbaikan Audit
- **Perbaikan Audit Pra-9B (`0019b`, `0019c`, `0020`):** pemisahan policy tulis `app_settings` (`multiple_permissive_policies = 0`), penyatuan seluruh sumber data kontak/WhatsApp/nama perusahaan ke `getPublicSiteSettings()`, guard MFA anti-lockout (`admin_set_setting` & `adminUnenrollTotpAction`), serta buku besar stok lengkap (`0020_stock_ledger_complete.sql` + `reconcile_sale_stock()`).
- **Database & RPC 9B (`0021_admin_transactions_core.sql`, `0022_admin_rfq_orders_rpcs.sql`):** tabel `internal_notes` (append-only), kolom transaksi & pengiriman pada `orders`/`rfq`/`rfq_events`, perluasan `app_settings` (`delivery_schedule`, `rfq_quote_validity_days`, `commerce_settings`), RPC pelanggan `get_payment_instructions` & `get_commerce_public`, penyatuan sumber hari layanan dinamis pada `set_delivery_preference` (menyelesaikan item "hari Minggu hard-coded" dari Kekurangan Akhir), job `pg_cron` `vcom_expire_stale_quotes`, serta seluruh RPC admin 9B (`admin_quote_rfq`, `admin_set_rfq_status`, `admin_verify_payment`, `admin_update_order_status`, `admin_cancel_order`, `admin_mark_refunded`, `admin_confirm_delivery`, `admin_upsert_delivery_zone`, `admin_set_zone_active`).
- **Antarmuka Admin & Integrasi Pelanggan:** `/admin/rfq`, `/admin/rfq/[id]`, `/admin/rfq/[id]/penawaran` (+ `/akun/penawaran/[id]/penawaran`), `/admin/pesanan`, `/admin/pesanan/[id]`, `/admin/pesanan/[id]/surat-jalan`, `/admin/pengantaran`, `/admin/pengantaran/cetak`, `/admin/log-audit`, perluasan `/admin/pengaturan`, ekspor CSV tahan *CSV injection*, sinkronisasi status ditolak/kurir/resi/jadwal terkonfirmasi di sisi pelanggan, serta kartu aktif pada `/admin`.
- **Pengujian:** `supabase/tests/rls/09_admin_9b.sql` (D.1–D.12) dan unit test Vitest Fase 9B di `src/features/admin/__tests__/admin.test.ts`.

## Fase 9A — Fondasi Admin, Dashboard, Katalog & Pengaturan
- **Database (`0017_admin_foundation.sql`, `0018_admin_catalog.sql`, `0019_app_settings.sql`):** `app_settings` (whitelist kunci & baca publik selektif), `admin_audit_logs` & `stock_movements` (append-only dengan trigger guard), pembaruan `public.is_admin()` mendukung kewajiban MFA (`aal2`), RPC transaksional `admin_upsert_category`, `admin_delete_category`, `admin_upsert_product`, `admin_delete_product`, `admin_adjust_stock`, `admin_set_setting`, serta pengetatan bucket `product-images`.
- **Keamanan & Shell Admin (`src/features/admin/`, `src/components/admin/`):** `requireAdmin()` server-side guard (`allowAal1ForMfaPage` untuk `/admin/keamanan`), header keamanan `/admin/:path*` di `next.config.ts` (`X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `X-Frame-Options: DENY`), `AdminShell` responsif dengan sidebar, drawer mobile, indikator AAL, dan pengingat/auto-logout inaktivitas 30 menit.
- **Halaman Admin Fase 9A (`src/app/(admin)/admin/`):** `/admin` (dashboard KPI & alert stok rendah), `/admin/keamanan` (enroll/verifikasi/cabut TOTP MFA & toggle `admin_mfa_required`), `/admin/kategori`, `/admin/produk`, `/admin/produk/baru`, `/admin/produk/[id]`, `/admin/produk/[id]/stok` (penyesuaian stok + riwayat `stock_movements`), dan `/admin/pengaturan` (cache tag `app-settings` terhubung ke `/kontak`, `/tentang`, `UserFooter`, dan `TrustMetricsSection` via `getPublicSiteSettings()`).
- **Tes RLS & Unit:** `supabase/tests/rls/08_admin_9a.sql` (G.1–G.8) dan `src/features/admin/__tests__/admin.test.ts`.

## Fase 8 — Akun Lengkap, Halaman Statis/Legal, Kontak, Blog, SEO & i18n Berprefix
- **i18n Berprefix (`localePrefix: 'as-needed'`):** Bahasa Indonesia di `/` dan Bahasa Inggris di `/en/...` (`src/lib/i18n/routing.ts`, `navigation.ts`, `src/app/[locale]/`, middleware gabungan Supabase + next-intl, proteksi `/akun`/`/checkout`/`/servis/baru` di kedua bahasa, `/admin` tetap ID & `/en/admin` diarahkan aman ke `/admin`, serta `npm run i18n:check`).
- **Akun & Privasi (`0014_account_privacy.sql`, `src/features/account/`):** Dashboard `/akun` (4 KPI + aktivitas terbaru gabungan), `/akun/profil` (ubah profil, ganti password dengan verifikasi password lama, ubah email konfirmasi Supabase, keluar semua perangkat), dan `/akun/privasi` (RPC `create_privacy_request` selaras UU PDP).
- **Halaman Statis & Legal (`src/features/content/`):** `/tentang`, `/syarat-ketentuan`, `/syarat-sewa`, `/kebijakan-privasi`, `/kebijakan-retur-garansi` lengkap dengan banner DRAF khusus dev/staging.
- **Kontak (`0015_contact_messages.sql`, `src/features/contact/`):** `/kontak` dengan info perusahaan, peta Leaflet malas, tombol WhatsApp, dan form pesan terproteksi RPC `submit_contact_message` (5/hash/jam, 100 global/jam, honeypot, waktu isi minimum).
- **Blog (`0016_blog.sql`, `src/features/blog/`):** `/blog` (paginasi 9/hal, filter tag, empty state ramah `/en/blog`), `/blog/[slug]` (`react-markdown` + `rehype-sanitize` anti-XSS, TOC otomatis, waktu baca, artikel terkait, JSON-LD `Article` + `BreadcrumbList`, dynamic OG image), serta 3 artikel dev seed (`04_blog_demo.sql`).
- **SEO Teknis & Halaman Galat (`src/features/seo/`):** `sitemap.ts`, `robots.ts`, `manifest.ts`, `opengraph-image.tsx` (default + produk + blog), `icon.tsx`, `metadataBase` (`NEXT_PUBLIC_SITE_URL`), `noindex` halaman privat, serta `not-found.tsx`, `error.tsx`, `global-error.tsx`, dan `loading.tsx`.

## Fase 7 — Servis & Garansi
- Migration `0013_service_warranty_workflow.sql`: enum `service_issue_category` & nilai `'cancelled'` pada `ticket_status`, perluasan kolom & constraint `service_tickets`/`ticket_events`, trigger pencatat status & trigger guard, hardening RLS & bucket privat `service-photos` (maks 5 MB, JPG/PNG/WEBP), RPC `create_service_ticket`, `add_ticket_photos`, `add_ticket_note`, `cancel_service_ticket`, `link_warranty_to_account`, serta `check_warranty_by_serial(p_serial, p_client_hash)` dengan tabel rate-limit `warranty_lookup_attempts` dan pembersihan berkala `pg_cron` (`vcom_cleanup_warranty_lookups`).
- Dev seed `supabase/seed/dev/03_warranties_demo.sql` (`DEMO-SN-1001`, `DEMO-SN-1002`, `DEMO-SN-9001`).
- Modul Garansi (`src/features/warranty/`): halaman publik `/garansi` (cek garansi 3 status + rate-limit + honeypot + hash IP server-side dengan `WARRANTY_HASH_SALT`), halaman `/akun/garansi` (daftar garansi milik user, form tautkan garansi dari pesanan `delivered`, tombol Ajukan Klaim), dan unit test Vitest.
- Modul Servis (`src/features/service/`): halaman publik `/servis`, wizard 3 langkah `/servis/baru` (draf `localStorage`, opsi tautan garansi aktif / RFQ `accepted`, upload foto pasca-tiket, cek jangkauan jemput Jabodetabek), halaman `/akun/servis` & `/akun/servis/[id]` (foto signed URL, timeline `ticket_events`, tambah catatan, batalkan tiket `open`), tautan di `/akun`, dan unit test Vitest.

## Fase 6 — Pengantaran Jabodetabek, Peta, Jangkauan & Jadwal
- Migration `0012_delivery_geo_schedule.sql`: koordinat perkiraan pada `delivery_zones`, validasi rentang koordinat & trigger `is_pin_outside_jabodetabek` pada `addresses`, kolom `preferred_delivery_date`/`preferred_delivery_window` pada `orders`, dan RPC `set_delivery_preference()` (`SECURITY DEFINER`, `SET search_path = ''`, validasi kepemilikan/status/rentang tanggal/hari Minggu + log `orders_events`).
- Modul Pengantaran (`src/features/delivery/`): pengecek jangkauan 3 status (`Tercakup`, `Perlu konfirmasi`, `Di luar area`) yang memakai `getShippingQuote` sebagai single source of truth, peta Leaflet + OpenStreetMap lazy-loaded (`ssr: false` + `IntersectionObserver`, pasif default, custom `L.divIcon`, daftar teks alternatif aksesibel), pin picker opsional (`PinPickerMapLazy`), form preferensi jadwal (`DeliveryPreferenceForm`), dan 5 unit test Vitest.
- Halaman publik `/pengantaran` dengan Hero, Coverage Checker, Peta Jangkauan, Cara Kerja, Syarat Serah Terima & Jam Operasional, 5 FAQ Accordion, CTA WhatsApp, metadata Open Graph, dan JSON-LD `Service` (`areaServed` dari `delivery_zones`).
- Integrasi minimal pada `src/features/orders/`: pin picker opsional di `AddressForm`, preferensi jadwal opsional di `CheckoutClient` (dipanggil via `set_delivery_preference` setelah `create_order`), manajemen preferensi di halaman pembayaran & detail pesanan, serta tautan `"Buka titik di peta"` di detail pesanan.

## Fase 5 — Keranjang, Checkout, & Riwayat Pesanan (B2C)
- Migration `0011_orders_workflow.sql`: `products.stock_sale`, kolom pembayaran & snapshot alamat pada `orders`, tabel `orders_events` + trigger otomatis, trigger guard `trg_guard_order_mutation`, hardening RLS `orders`/`order_items`, RPC `create_order`, `cancel_order`, `submit_payment_proof`, `expire_stale_orders`, `expire_own_stale_orders`, serta bucket privat `payment-proofs` (maks 5 MB, JPG/PNG/PDF).
- Modul Keranjang (`src/features/cart/`): `CartProvider` sinkron antar tab (`localStorage` tahan data rusak), mini-cart `Sheet` + badge header, tombol "Tambah ke Keranjang" di `/beli/[slug]`, dan halaman `/keranjang` dengan validasi harga/stok server.
- Modul Pesanan (`src/features/orders/`): antarmuka `PaymentProvider` (`manual-transfer`), `getShippingQuote` Jabodetabek, manajemen alamat `/akun/alamat`, checkout `/checkout`, instruksi bayar & unggah bukti `/akun/pesanan/[id]/bayar`, riwayat & detail `/akun/pesanan`, dan invoice siap cetak `/akun/pesanan/[id]/invoice`.

## Fase 4 — Alur RFQ Sewa Korporat
- Migration `0010_rfq_workflow.sql`: tabel `rfq_events` + trigger pencatatan otomatis, RPC `cancel_rfq()` dan `respond_to_quote()` (`SECURITY DEFINER`, `SET search_path = ''`), trigger pengaman mutasi kolom sensitif, batas laju 5 RFQ/24 jam, constraint panjang teks/durasi/qty/maks 30 item, dan hardening RLS `rfq` & `rfq_items`.
- Wizard RFQ 4 langkah mobile-first di `/penawaran` (`src/features/rfq/components/rfq-wizard.tsx`) dengan draf `localStorage` aman (tanpa NPWP/file), prefill `?produk=<slug>` & profil, unggah dokumen privat (validasi MIME + ekstensi + 5 MB di server), validasi ulang produk di Server Action, dan halaman konfirmasi bernomor referensi.
- Halaman pantau status & detail RFQ di `/akun/penawaran` dan `/akun/penawaran/[id]` dengan signed URL dokumen berumur pendek, garis waktu `rfq_events`, serta dialog konfirmasi Terima/Tolak/Batalkan.

## Fase 3 — Katalog & Detail Produk (Sewa dan Jual)
- Katalog `/sewa` dan `/beli` berbasis URL `searchParams` dengan validasi Zod aman (`parseCatalogSearchParams`), filter kategori, merek, rentang harga, ketersediaan stok, pencarian dengan debounce, pengurutan, paginasi 12 item/halaman, dan mobile bottom `FilterSheet` + chip filter aktif.
- Halaman detail `/sewa/[slug]` dan `/beli/[slug]` dengan ISR (`revalidate = 60`), `generateStaticParams`, galeri gambar `next/image`, tabel spesifikasi `specs`, status ketersediaan tanpa angka stok persis, produk serupa (maks 4), breadcrumbs, metadata Open Graph, dan JSON-LD `Product`.
- Migration `0009_catalog_indexes.sql`, perluasan seed hingga 24 produk bervariasi, konfigurasi `images.remotePatterns` Supabase Storage, dan unit test Vitest (`npm run test`).

## Fase 2 — Design System, Layout User & Homepage
- Design System di `src/components/ui/` (`Button`, `Card`, `Badge`, `Input`, `Textarea`, `Select`, `Label`, `Accordion`, `Skeleton`, `Separator`, `Sheet`) dengan token di `src/styles/tokens.css`, tipografi `Plus Jakarta Sans`, `prefers-reduced-motion`, dan halaman internal `/dev/ui` (khusus development).
- Layout User di `src/components/user/` dan `src/app/(user)/layout.tsx`: sticky header responsif + mobile Sheet, bottom navigation 5 item (safe-area-inset-bottom), footer dengan accordion mobile, pemilih bahasa ID/EN, tombol WhatsApp mengambang, dan route placeholder "Segera hadir".
- Homepage modular di `src/features/home/` & `src/app/(user)/page.tsx` dengan 9 section, data produk & area Jabodetabek langsung dari Supabase, konfigurasi klaim di `src/lib/site-config.ts`, metadata Open Graph, dan JSON-LD `Organization`.

## Fase 1 — Database & Auth
- Project Supabase baru `v-com-id` (`ref: xxygmrowmxiutzynbojl`, region `ap-southeast-1`, Free tier).
- 7 migration SQL berurutan di `supabase/migrations/` (`0001_profiles` hingga `0007_rls_policies`) mencakup 13 tabel, enum, nomor otomatis RFQ/Order/Ticket, trigger `handle_new_user`, trigger `prevent_role_escalation` (`SECURITY INVOKER`), fungsi `is_admin()`, RPC `check_warranty_by_serial()`, RLS di semua tabel, dan 3 storage bucket.
- Seed data contoh di `supabase/seed/` (5 kategori, 10 produk sewa/jual, 9 `rental_items`, 20 zona pengantaran Jabodetabek).
- Tipe database digenerate ke `src/types/database.types.ts`.
- Modul Auth di `src/features/auth/` dan route group `(auth)` (`/login`, `/register`, `/lupa-password`, `/reset-password`), `/api/auth/callback`, serta `/akun`.
- Middleware `src/lib/supabase/middleware.ts` memakai `getUser()` untuk melindungi `/admin` (khusus `role = 'admin'`) dan `/akun`.
- Verifikasi RLS & Supabase Security/Performance Advisors lulus.

## Fase 0 — Fondasi
- Inisialisasi Next.js (App Router, TypeScript strict), Tailwind CSS v4, dan konfigurasi `shadcn/ui`.
- Struktur modular berbasis fitur di bawah `src/` serta direktori `supabase/`, `public/`, dan `docs/`.
- Konfigurasi ESLint, Prettier, `.env.example`, dan koneksi Supabase client/server/middleware.
- Konfigurasi `next-intl` tanpa prefix URL (default `id`, cookie-based untuk user, admin tetap `id`).
- Design tokens (`#2563EB`, `#EFF6FF`, `#FFFFFF`, `#0F172A`, `Plus Jakarta Sans`, `rounded-2xl`, dark mode opsional).
- Layout dasar kosong untuk `(user)` (**V-com**) dan `(admin)/admin` (**V-com Admin**).


## Fase 9C — Admin Operasional & Koreksi Audit 9B
- Menambahkan pemeriksa otomatis `scripts/check-admin-guards.mjs` (`npm run check:admin`, ikut di `npm run lint`) + unit test.
- Menambahkan konfigurasi & suite E2E Playwright (`tests/e2e/admin-access.spec.ts`, `revalidation.spec.ts`, `service-warranty-9c.spec.ts`).
- Memperketat hak `EXECUTE` seluruh fungsi `public` (`0022b_function_privileges.sql` + `10_function_privileges.sql`) dan menambah 2 indeks FK (`0022c_fk_indexes.sql`).
- Membangun modul admin 9C lengkap: Servis (`/admin/servis` + estimasi biaya + tanda terima), Garansi (`/admin/garansi` + registrasi atomik pada pesanan `delivered`), Pesan Kontak (`/admin/pesan`), Privasi UU PDP (`/admin/privasi`), Blog CMS (`/admin/blog` dengan `rehype-sanitize` & bucket `blog-images`), Pengguna & Peran (`/admin/pengguna`, wajib `aal2`), dan Laporan (`/admin/laporan` dengan grafik SVG ringan + `docs/REPORTS.md`).
