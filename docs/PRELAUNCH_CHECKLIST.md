# Checklist Pra-Peluncuran (Pre-Launch Checklist) Via Computama (v-com.id)

Semua item di bawah ini menggunakan nilai sementara (`PLACEHOLDER`) selama masa pengembangan. **Wajib** diganti dengan data resmi perusahaan sebelum situs dipublikasikan.

## 1. Identitas Perusahaan & Klaim Layanan
Lokasi file: [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) (cari kata kunci `PLACEHOLDER`)

- [x] `companyLegalName`: Nama usaha resmi ditetapkan sebagai `"Via Computama"` (tanpa awalan PT).
- [ ] **NIB & Nama Penanggung Jawab (PEMBLOKIR PELUNCURAN)**: Isi `nib` dan `responsiblePerson` di `/admin/pengaturan` (`app_settings.company_profile`); tampil di halaman Kebijakan Privasi & Syarat & Ketentuan.
- [x] `email`: Diisi email resmi toko `viacomputertangerang@gmail.com` (`0035_seed_company_profile.sql` & `site-config.ts`).
- [x] `phoneDisplay`: Diisi telepon resmi toko `+62 857-1111-7108` (`tel:+6285711117108`, juga Admin 2 WhatsApp).
- [x] `officeAddress`: Diisi alamat resmi `Jl. Inpres XI No. 54, RT 05/RW 08, Larangan, Kota Tangerang, Banten 15154` (listing Maps `"ViaComputer"`).
- [ ] `operatingHours`: Sesuaikan jam operasional layanan pelanggan.
- [ ] `rfqResponseEta`: Sesuaikan estimasi waktu respons penawaran RFQ korporat (saat ini `"1×24 jam kerja"`).
- [ ] `pricesIncludeTax`: Tentukan kebijakan PPN (`true` / `false` / `null`) di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] `bankTransfer`: Ganti nama bank, nomor rekening, dan atas nama rekening resmi perusahaan di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] `invoiceSeller`: Lengkapi badan usaha, NPWP, alamat, email, dan telepon penjual pada invoice di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] Konsultasikan dengan akuntan kebutuhan faktur pajak dan format invoice resmi.
- [ ] `returnPolicySummary`: Verifikasi teks kebijakan pengembalian pembelian B2C bersama tim legal.
- [ ] `warehouseLocation`, `deliveryPromise`, `deliveryOperatingHours`, `deliveryWindows`: Ganti koordinat gudang, alamat operasional, dan slot waktu pengantaran di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) dengan data operasional nyata.
- [ ] Ganti tile OSM publik (`osmTileUrl` di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts)) dengan penyedia tile berbayar/self-host sebelum trafik produksi; patuhi kebijakan penggunaan OpenStreetMap.
- [ ] `trustMetrics`: Verifikasi angka SLA respon/kirim, kapasitas unit siap deployment, dan minimal durasi kontrak.

## 2. Logo Klien & Aset Visual
- [x] **Logo Klien & Testimoni (Fase 11C selesai)**: slot placeholder kosong sudah disembunyikan otomatis bila belum ada data aktif; unggah logo resmi (PNG/JPG/WebP, maks 2 MB) dan testimoni berpersetujuan (`consent_confirmed = true`) melalui `/admin/konten`.
- [ ] Unggah foto asli unit laptop/PC ke Supabase Storage bucket `product-images` dan perbarui kolom `images` pada tabel `public.products`.
- [ ] Hapus seluruh data demo di `supabase/seed/dev/01_catalog.sql` (sebelumnya `supabase/seed/01_catalog.sql`) dari database produksi, ganti dengan produk, harga, spesifikasi, dan foto asli. Seed hanya untuk development.

## 3. Environment Variables Produksi (Vercel)
Lokasi template: [.env.example](file:///d:/V-com.id/.env.example) | Lokal: `.env.local`

- [ ] `NEXT_PUBLIC_SITE_URL` & `NEXT_PUBLIC_APP_URL`: Set ke domain produksi (`https://v-com.id`).
- [ ] `PUBLIC_HOST` (`v-com.id`) & `ADMIN_HOST` (`admin.v-com.id`) — khusus server-side, JANGAN beri prefix `NEXT_PUBLIC_`.
- [ ] `NEXT_PUBLIC_WHATSAPP_NUMBER`: Set ke nomor WhatsApp Business resmi V-com (format `628...`).
- [ ] `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Pastikan mengarah ke project `v-com-id` (`xxygmrowmxiutzynbojl`).
- [ ] `WARRANTY_HASH_SALT` (`>= 32` karakter), `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, & `TURNSTILE_SECRET_KEY` (pastikan hostname `v-com.id` dan `admin.v-com.id` terdaftar di Cloudflare Turnstile).
- [ ] **Verifikasi nol `SUPABASE_SERVICE_ROLE_KEY`**: TIDAK BOLEH ada di Vercel, `.env`, Next.js, atau GitHub Actions (hak tinggi hanya di Supabase Edge Functions).

## 4. Pengaturan Auth di Supabase Dashboard (`v-com-id`)
- [ ] **Authentication -> URL Configuration -> Site URL:** tetap `https://v-com.id`.
- [ ] **Authentication -> URL Configuration -> Redirect URLs:** daftarkan `https://v-com.id/**`, `https://www.v-com.id/**`, `https://admin.v-com.id/**`, `https://admin.v-com.id/api/auth/admin-callback` (plus `http://admin.localhost:3000/**` untuk dev).
- [ ] **Edge Functions Secrets:** isi `ADMIN_URL=https://admin.v-com.id` bersama `SITE_URL`, `RESEND_API_KEY`, `EMAIL_CRON_SECRET`, dan `EMAIL_FROM`.
- [ ] **Authentication → Providers → Email:** pastikan **Confirm email** aktif dan SMTP kustom terkonfigurasi agar tidak terkena batas rate-limit email bawaan.

## 5. Halaman Legal & Kebijakan
- [ ] **Tinjauan penasihat hukum (WAJIB sebelum launch)**: Kebijakan Privasi (`/kebijakan-privasi` & `/en/kebijakan-privasi`) dan Syarat & Ketentuan (`/syarat-ketentuan` & `/en/syarat-ketentuan`) telah ditulis ulang secara dwibahasa mengacu pada UU 27/2022, PP 33/2026, UU 8/1999, UU ITE, PP 80/2019, dan Permendag 19/2026 (sumber di [docs/LEGAL_SOURCES.md](file:///d:/V-com.id/docs/LEGAL_SOURCES.md)), namun **perlu ditinjau penasihat hukum** sebelum situs dipublikasikan.
- [ ] Tinjau teks persetujuan pemrosesan data RFQ (`rfq.wizard.consentPrefix`) di `src/messages/id/rfq.json` dan `src/messages/en/rfq.json` bersama tim legal sebelum publikasi.

---

## KEKURANGAN AKHIR (DITUNDA SAMPAI SEBELUM LAUNCH)

Daftar terpusat seluruh data nyata, konfigurasi operasional, dan verifikasi lapangan yang sengaja ditunda sampai menjelang peluncuran produksi (selalu diperbarui tiap fase):

- [ ] **Koordinat gudang/kantor**: ganti `warehouseLocation` (lat/lng & alamat operasional) di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] **Hari & jam pengantaran nyata, janji layanan pengantaran**: perbarui `deliveryPromise`, `deliveryOperatingHours`, `deliveryWindows`, dan `deliveryClosedDays` di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] **Daftar kecamatan & ongkir nyata**: perbarui seluruh baris tabel `public.delivery_zones` ([02_delivery_zones.sql](file:///d:/V-com.id/supabase/seed/02_delivery_zones.sql) dan database produksi `xxygmrowmxiutzynbojl`).
- [ ] **Verifikasi koordinat pusat zona**: validasi `delivery_zones.latitude` & `longitude` ([0012_delivery_geo_schedule.sql](file:///d:/V-com.id/supabase/migrations/0012_delivery_geo_schedule.sql)) agar akurat terhadap titik layanan operasional.
- [ ] **Skor Lighthouse mobile & uji perangkat nyata**: ukur Lighthouse mobile (sebelum/sesudah peta Leaflet di `/pengantaran`, `/`, `/sewa`, `/beli`) dan lakukan uji langsung pada HP asli (Android/iOS).
- [ ] **Rekening bank, `pricesIncludeTax`, data penjual invoice, kebijakan retur & konsultasi faktur pajak**: perbarui `bankTransfer`, `pricesIncludeTax`, `invoiceSeller`, dan `returnPolicySummary` melalui `/admin/pengaturan` (`commerce_settings`, cadangan di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts)), serta tinjau format [invoice-view.tsx](file:///d:/V-com.id/src/features/orders/components/invoice-view.tsx) bersama akuntan.
- [ ] **Penyedia tile peta produksi**: ganti `osmTileUrl` publik OpenStreetMap di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) dengan penyedia tile berbayar/self-host sesuai kebijakan penggunaan OSM.
- [ ] **Hapus data demo (`supabase/seed/dev/`) dari produksi**: bersihkan seluruh data katalog & garansi demo ([supabase/seed/dev/](file:///d:/V-com.id/supabase/seed/dev/)) dari database produksi sebelum publikasi.
- [ ] **Pengaturan Auth dashboard, halaman legal, dan teks persetujuan data**: atur Site URL, Redirect URLs, Confirm Email & SMTP di dashboard Supabase `v-com-id`; lengkapi [kebijakan-privasi/page.tsx](file:///d:/V-com.id/src/app/(user)/kebijakan-privasi/page.tsx) & [syarat-ketentuan/page.tsx](file:///d:/V-com.id/src/app/(user)/syarat-ketentuan/page.tsx); tinjau teks persetujuan di [id.json](file:///d:/V-com.id/src/messages/id.json) & [en.json](file:///d:/V-com.id/src/messages/en.json).
- [ ] **Layanan servis & garansi (`serviceConfig` & `warrantyConfig`)**: ganti estimasi waktu diagnosis/perbaikan, tarif diagnosis (jika ada), alamat & jam drop-off, masa garansi resmi, cakupan, dan pengecualian garansi di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) bersama tim operasional & legal.
- [ ] **Secret server `WARRANTY_HASH_SALT` & opsional Turnstile (Fase 10)**: buat dengan `openssl rand -hex 32` dan isi di environment variables Vercel (wajib ≥ 32 karakter di produksi, jangan pernah commit ke git; template di [.env.example](file:///d:/V-com.id/.env.example)), serta evaluasi penambahan Cloudflare Turnstile untuk form publik cek garansi & kontak.
- [x] **Pembersihan berkas yatim di Storage (Fase 10B-C selesai)**: halaman `/admin/sistem/berkas` + RPC `admin_list_orphan_files` (manual dry-run & konfirmasi admin, tanpa hapus otomatis).
- [ ] **Hapus data garansi demo (`DEMO-SN-xxxx`)**: hapus seluruh baris dari [03_warranties_demo.sql](file:///d:/V-com.id/supabase/seed/dev/03_warranties_demo.sql) di database produksi sebelum publikasi.
- [ ] **Tinjauan hukum dokumen legal & placeholder sewa/privasi**: tinjau seluruh draf di `/syarat-ketentuan`, `/syarat-sewa`, `/kebijakan-privasi`, `/kebijakan-retur-garansi`, serta ganti nilai `legalConfig` (`lastUpdated`, `dataControllerEmail`, `rentalDepositPlaceholder`, `rentalLateFeePlaceholder`) di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) bersama penasihat hukum sebelum launch.
- [ ] **Domain kanonis (`NEXT_PUBLIC_SITE_URL`), ikon & gambar OG final**: isi `NEXT_PUBLIC_SITE_URL` (`https://v-com.id`) di Vercel; ganti placeholder [opengraph-image.tsx](file:///d:/V-com.id/src/app/opengraph-image.tsx), [icon.tsx](file:///d:/V-com.id/src/app/icon.tsx), dan [manifest.ts](file:///d:/V-com.id/src/app/manifest.ts) dengan aset merek final; aktifkan `localBusinessSchemaReady: true` di [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts) hanya setelah alamat & jam operasional nyata terisi.
- [ ] **Hapus artikel blog demo (`supabase/seed/dev/04_blog_demo.sql`)**: bersihkan artikel demo di [04_blog_demo.sql](file:///d:/V-com.id/supabase/seed/dev/04_blog_demo.sql) dari produksi atau ganti dengan artikel editorial final.
- [ ] **Banner cookie (bila menambah analitik di masa depan)**: saat ini situs hanya memakai cookie fungsional (sesi & bahasa); bila kelak menambah analitik/iklan pihak ketiga, tambahkan persetujuan cookie sesuai UU PDP.
- [ ] **Urutan aman aktivasi MFA Admin (`/admin/keamanan`)**: buat & promosikan admin pertama via SQL, login dan daftarkan TOTP hingga sesi `AAL2`, lalu baru aktifkan `admin_mfa_required = true` agar tidak terkunci dari panel `/admin`.
- [ ] **Konfigurasi JWT Expiry di Supabase Dashboard**: tinjau dan atur masa berlaku JWT (`Authentication -> Settings`) di project `v-com-id` (`xxygmrowmxiutzynbojl`) agar sesuai kebijakan sesi produksi.
- [ ] **Isi data nyata di `/admin/pengaturan`**: lengkapi `company_profile` (nama legal, email, telepon, alamat, jam operasional, WhatsApp) dan `trust_metrics` (SLA, kapasitas unit, min kontrak); selama kosong, situs publik memakai fallback placeholder [site-config.ts](file:///d:/V-com.id/src/lib/site-config.ts).
- [ ] **Opsional Fase 10 — Impor katalog CSV**: tambahkan fitur impor katalog via CSV di `/admin/produk` *(catatan: pencatatan buku besar `stock_movements` untuk checkout/batal/kedaluwarsa telah diselesaikan di `0020_stock_ledger_complete.sql`)*.
- [x] **Email transaksional & infrastruktur outbox (Fase 10B-A selesai, tinggal isi secret & Vault)**: tabel `email_outbox`, trigger 20 peristiwa, 20 templat ID/EN, Edge Function `send-emails` (deployed), dan halaman `/admin/email`. **Tindakan pemilik proyek:** isi `RESEND_API_KEY` + `EMAIL_CRON_SECRET`, simpan di Vault, jadwalkan `pg_cron`, konfigurasi Resend SMTP Auth & DNS SPF/DKIM/DMARC sesuai [OPERATIONS.md](file:///d:/V-com.id/docs/OPERATIONS.md).
- [ ] **Data nyata Pengantaran/Jadwal, Pembayaran/Invoice & Teks Legal Penawaran (Fase 9B)**: isi `delivery_schedule`, `rfq_quote_validity_days`, dan `commerce_settings` di `/admin/pengaturan`, serta tinjau teks legal placeholder *"bukan kontrak mengikat sampai disetujui kedua pihak"* pada [rfq-quote-print.tsx](file:///d:/V-com.id/src/features/admin/components/rfq-quote-print.tsx) bersama tim legal.
- [x] **Optimasi Performa `/penawaran` (202 kB → 117 kB First Load JS — Selesai Fase 10A)**: wizard RFQ dipecah per langkah dengan muat malas (`next/dynamic`) dan dynamic import `zod`.
- [ ] **Tinjauan Pengaturan Auth Supabase (Pra-launch)**: verifikasi panjang password minimum, proteksi password bocor (jika tersedia di plan), konfirmasi email, batas laju login/registrasi, dan masa berlaku OTP di dashboard Supabase `v-com-id` (`xxygmrowmxiutzynbojl`).
- [ ] **Retensi Data Pesan Kontak & Transaksi (Pra-launch)**: tentukan kebijakan retensi data `contact_messages` (mis. arsip/hapus setelah 1–2 tahun) dan tinjauan hukum atas retensi catatan transaksi keuangan setelah anonimisasi akun.
- [ ] **Konfigurasi Masa Garansi Bawaan & Teks Estimasi Servis (Fase 9C)**: isi `app_settings.warranty_config.default_months` (saat ini `null`, wajib diisi sebelum registrasi garansi massal tanpa override per unit) dan tinjau teks disclaimer estimasi biaya servis bersama tim operasional.
- [x] **Pencabutan Login `auth.users` Saat Anonimisasi (Fase 10B-B selesai)**: Edge Function terisolasi `admin-user-actions` (deployed, wajib JWT admin `aal2`, tanpa `SUPABASE_SERVICE_ROLE_KEY` di Next.js) + tombol **"Selesaikan anonimisasi akun"** di `/admin/privasi` (tidak memakai `deleteUser` agar transaksi keuangan tetap utuh).
- [x] **Dasbor Kesiapan Launch & Pembersihan Data Demo (Fase 10B-D selesai)**: halaman `/admin/peluncuran`, RPC `admin_prelaunch_status()` & `admin_purge_demo_data()` (dry-run + konfirmasi `HAPUS DATA DEMO` + `aal2`), serta CLI `npm run check:prelaunch`.
- [ ] **Hapus akun uji E2E & pastikan `admin_mfa_required = true` (Koreksi Pra-10A)**: hapus seluruh akun uji (`user.uji@v-com.id`, `admin.uji@v-com.id`, atau akun uji lain yang dipakai Playwright) dari Supabase Auth, pastikan `.env.test.local` tidak ada di server produksi, dan aktifkan `admin_mfa_required = true` di `/admin/keamanan` setelah admin produksi terdaftar MFA TOTP (`AAL2`).
- [ ] **Replay seluruh 45 migration dari nol (`0001`–`0045`, PENDING)**: nyalakan Docker Desktop lalu jalankan `npx supabase start && npx supabase db reset` (JANGAN `--linked`) di lokal sesuai [docs/DATABASE.md](DATABASE.md) sebelum go-live.
- [ ] **Aset merek resmi di `public/brand/` (PENDING)**: ekstrak `logo-via-computer.zip` dan `peta-via-computer.webp` ke `public/brand/` agar logo wordmark resmi, favicon resmi, dan peta statis `/kontak` menggantikan aset sementara (peringatan aktif di `/admin/peluncuran`).
- [ ] **Suite RLS penuh via `psql` (`01`–`20` termasuk `04` & `08`, PENDING)**: isi `DATABASE_URL` (jangan pernah dikomit) lalu jalankan `DATABASE_URL="postgres://..." npm run db:test`.
- [ ] **Suite E2E terautentikasi (PENDING)**: isi `.env.test.local` (`E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`), lalu jalankan `E2E_ALLOW_WRITES=1 PLAYWRIGHT_CHANNEL=msedge npm run test:e2e` (mencakup unggah foto 6 MB terkompresi, konfirmasi ongkir, mode WhatsApp, pembayaran, dan revalidasi), lalu hapus akun uji sebelum launch.
- [ ] **Konfirmasi biaya ongkir zona pengantaran (`delivery_zones.fee_confirmed`, PENDING)**: saat ini 20/20 zona aktif berstatus `fee_confirmed = false`; buka `/admin/pengantaran`, cek ongkir nyata per kota/kecamatan, dan centang **"Biaya sudah benar"** (atau konfirmasi massal per kota) sebelum menerima checkout B2C.
- [ ] **Relay Gmail Apps Script & SMTP Auth Gratis (PENDING)**: pasang skrip relay di [docs/email/apps-script/README.md](file:///d:/V-com.id/docs/email/apps-script/README.md) (`EMAIL_PROVIDER=gmail_script`, `GMAIL_RELAY_URL`, `GMAIL_RELAY_SECRET`), serta konfigurasi Gmail SMTP kustom untuk Supabase Auth sesuai [docs/OPERATIONS.md](file:///d:/V-com.id/docs/OPERATIONS.md).
- [ ] **Cloudflare Turnstile & Lighthouse Staging (PENDING)**: isi `NEXT_PUBLIC_TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY` (server-only) di Vercel + aktifkan CAPTCHA Protection di Supabase Auth Dashboard; jalankan Lighthouse mobile pada URL terdeploy (`set TEMP=D:\tmp && npx lighthouse https://<url-produksi> --only-categories=performance,accessibility,best-practices,seo --preset=perf --output=html`, target `Performance >= 90`).
- [ ] **Uji unggah pada preview Vercel (Fase 13 Bagian 2 — PENDING)**: uji unggah foto produk/blog, bukti bayar, foto servis, dan PDF <= 4 MB pada deployment preview Vercel nyata untuk memastikan batas `bodySizeLimit: "4mb"`, kompresi klien, dan penghapusan EXIF/GPS bekerja mulus tanpa HTTP 413 atau timeout fungsi.
- [ ] **Pembersihan data demo pra-peluncuran (PENDING — dijalankan pemilik di `/admin/peluncuran`)**: ikuti urutan [docs/GO_LIVE_DATA.md](file:///d:/V-com.id/docs/GO_LIVE_DATA.md) (tambah produk nyata dulu sesuai [docs/DATA_ENTRY_GUIDE.md](file:///d:/V-com.id/docs/DATA_ENTRY_GUIDE.md), cek dry-run, lalu konfirmasi di `/admin/peluncuran` dengan sesi MFA `aal2`).
- [x] **Kontak WhatsApp Admin 1 & Admin 2, Mode WhatsApp & CMS Konten Situs (Fase 11B–13 selesai)**: Admin 1 (`+62 856-9454-0860`) & Admin 2 (`+62 857-1111-7108`) aktif di `app_settings.whatsapp_contacts`, mode (`chooser` / `first` / `round_robin`) diatur di `/admin/pengaturan`, dan konten Hero, Banner, FAQ, Logo Klien, Testimoni, serta Produk Unggulan dikelola di `/admin/konten` tanpa build ulang.
