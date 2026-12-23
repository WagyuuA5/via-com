# Laporan Fase 13 — Premium Polish, Transisi Data Nyata, Unggahan Produksi, Lightbox, Dwibahasa & WhatsApp (`docs/REPORT_PHASE_13.md`)

- **Tanggal:** 2026-12-23
- **Branch:** `feat/phase-13-premium-polish` (bercabang dari `feat/phase-12-real-data-free-stack`)
- **Target Supabase:** `v-com-id` (`project_ref: xxygmrowmxiutzynbojl`) — tidak menyentuh `sirkula`
- **Status Merge / Deploy:** BELUM merge ke `develop`/`main` dan BELUM deploy (sesuai aturan).

---

## 1. Ringkasan Per Bagian (0 → 7)

| Bagian | Cakupan Utama | Commit | Status |
|---|---|---|---|
| **Bagian 0** | Koreksi audit Fase 12: perbaikan 404 `/favicon.ico` (`public/favicon.ico`, 236 B), perbaikan hidrasi `LocaleSwitcher` (crawl 27 rute 3/3 hijau), inventaris otomatis 79 fungsi `SECURITY DEFINER` (`scripts/list-definer-functions.mjs` → `docs/SECURITY.md`), verifikasi RLS live | `80bfa9e` | **Selesai** |
| **Bagian 1** | Transisi data nyata: migration `0037_zone_fee_confirmed.sql` (`delivery_zones.fee_confirmed`), `admin_confirm_city_zone_fees`, UI konfirmasi biaya per zona & per kota di `/admin/pengantaran`, cek `/admin/peluncuran`, RLS `18_zone_fee_confirmed.sql` (6/6 PASS), hook `FORCE_EMPTY_DATA` (non-prod only), dry-run `admin_purge_demo_data`, `docs/GO_LIVE_DATA.md` & `docs/DATA_ENTRY_GUIDE.md` | `bf037e3` | **Selesai** |
| **Bagian 2** | Unggahan siap produksi: `experimental.serverActions.bodySizeLimit: "4mb"`, `src/lib/upload/limits.ts`, kompresor Canvas sisi klien zero-dep (`src/lib/upload/client-compress.ts`), pemroses server `sharp` (`src/lib/upload/server-image.ts` — validasi magic bytes, hapus EXIF/GPS, WebP ≤ 2000px/1600px, `blurDataURL` < 600 B, PDF ≤ 4 MB utuh), uji integrasi `upload.test.ts` (3/3 PASS) | `8b03885` | **Selesai** |
| **Bagian 3** | Tampilan Premium (13A): token elevasi 3 tingkat & gradien biru-sky (`tokens.css`, `globals.css`, `/dev/ui`), hero 2 kolom dengan visual perangkat CSS/SVG + kartu metrik nyata + latar ambient (mati di `reduced`/`lite`), layanan Bento Grid asimetris + sorotan hover rAF (`bento-spotlight-card.tsx`), garis waktu "Cara kerja", bilah CTA mengambang HP pasca-hero (`mobile-floating-cta.tsx`), header kaca hanya setelah scroll (`ScrollHeader`), dropdown Layanan aksesibel (`UserHeader`), indikator `UserBottomNav`, ilustrasi SVG kosong katalog + toolbar lengket, OG image merek baru (`opengraph-image.tsx`) | `278ac04` | **Selesai** |
| **Bagian 4** | Kartu Produk 4:3, Foto, Lightbox & Quick View (13B): `ProductCard` 4:3 dengan lencana Sewa/Jual, chip spesifikasi, zoom hover 1,04, tanpa elemen interaktif bersarang; **Lightbox zero-dep dimuat malas** (`product-lightbox.tsx` + `lightbox-math.ts`, FLIP 300ms, panah/geser/Esc/thumbnail/preload, zoom ketuk 2x/roda/pinch + pan clamp, geser ke bawah untuk tutup, `aria-modal`/focus trap/`inert`/44px/no-JS fallback); dialog `ProductQuickView`; halaman detail dengan tombol Bagikan, bilah CTA lengket HP, & tab Spesifikasi/Deskripsi/Pengantaran & Garansi; Vitest 5/5 + E2E `lightbox.spec.ts` 4/4 (3 viewport + axe + no-JS) | `01e306d` | **Selesai** |
| **Bagian 5** | Dwibahasa Lengkap (13C): migration `0038_bilingual_content.sql` (`products.name_en`, `products.description_en`, `categories.name_en`, `admin_upsert_product(jsonb)` signature sama, `admin_set_category_name_en`), RLS `19_bilingual_content.sql` (5/5 PASS), input EN + tombol "Salin dari ID" + lencana "EN belum diisi" di admin, pemilihan locale + pencarian ID/EN di publik, `LocaleSwitcher` mempertahankan query & hash, audit otomatis `tests/e2e/language-audit.spec.ts` | `b3976e1` | **Selesai** |
| **Bagian 6** | Penyempurnaan WhatsApp: migration `0039_whatsapp_mode.sql` (`app_settings.whatsapp_mode`: `'chooser'` \| `'first'` \| `'round_robin'`, `is_public = true`, `admin_set_setting` signature sama), helper murni `selectWhatsAppContact`, dukungan `localStorage` untuk `round_robin`, UI pemilih mode di `/admin/pengaturan`, Vitest `whatsapp.test.ts` 7/7 PASS & DB live 3/3 PASS | `809eb8e` | **Selesai** |
| **Bagian 7** | Gerbang akhir, tangkapan layar 4 lebar + 8 WebP kurasi (`docs/screenshots/`, semua ≤ 55 kB), laporan gabungan & dokumen PR | Commit akhir | **Selesai** |

> **Catatan View Transitions API (Bagian 4.5):** Diuji pada Next.js 15.5.29 + React 19 + `next-intl`; `experimental.viewTransition` masih eksperimental dan berisiko konflik dengan navigasi balik/maju lintas locale. Sesuai aturan, tidak dipaksakan — aplikasi menggunakan transisi FLIP Lightbox yang stabil dan fade ringan berbasis CSS.

---

## 2. Daftar Migration Baru (Live di `xxygmrowmxiutzynbojl`)

1. `supabase/migrations/0037_zone_fee_confirmed.sql` — Kolom `delivery_zones.fee_confirmed` (bawaan `false`), pembaruan `admin_upsert_delivery_zone(jsonb)` & `create_order(uuid, jsonb, text)` (signature sama), RPC `admin_confirm_city_zone_fees(text, boolean)`.
2. `supabase/migrations/0038_bilingual_content.sql` — Kolom opsional `products.name_en`, `products.description_en`, `categories.name_en`, pembaruan `admin_upsert_product(jsonb)` (signature sama), RPC `admin_set_category_name_en(uuid, text)`.
3. `supabase/migrations/0039_whatsapp_mode.sql` — Perluasan constraint `app_settings_allowed_keys_chk` dengan `whatsapp_mode`, pembaruan `admin_set_setting(text, jsonb)` (signature sama).

### Keluaran Dry-Run Data Demo (`xxygmrowmxiutzynbojl`, tidak ada data dihapus)
- `demo_products = 0`, `demo_rental_items = 0`, `demo_stock_movements = 0`, `demo_posts = 3`, `demo_warranties = 3`, `active_zones = 20`.

---

## 3. Tabel Angka Performa & Bundel (Sebelum vs Sesudah Fase 13)

### A. Ukuran Bundel Produksi (`next build` — 141/141 halaman statis `●` tetap terjaga)

| Rute | Fase 12 (Baseline) | Fase 13 (Sesudah) | Selisih | Anggaran |
|---|---:|---:|---:|---|
| Shared JS (semua rute) | `103 kB` | `103 kB` | **0 kB** | `<= +8 kB` |
| `/[locale]` (Beranda ID/EN) | `155 kB` | `157 kB` | **+2 kB** | `<= +8 kB` |
| `/[locale]/beli` (Katalog) | `181 kB` | `183 kB` | **+2 kB** | `<= +8 kB` |
| `/[locale]/sewa/[slug]` & `/beli/[slug]` | `146 kB` | `150 kB` | **+4 kB** | `<= +8 kB` |
| `/[locale]/penawaran` (Wizard RFQ) | `135 kB` | `< 160 kB` | **Tetap aman** | `< 160 kB` |
| `/admin` (Panel Admin — tanpa gerak) | `107 kB` | `107 kB` | **0 B** | **0 B (terbukti)** |

### B. Anggaran Gerak & Performa Mobile (`tests/perf/motion-budget.spec.ts`, HP 390×844, CPU 4×, Build Produksi)

| Rute | CLS (≤ 0,02) | LCP (ms) | Jank >33ms (≤ 5%) | Frame Terburuk (< 100ms) | Status |
|---|---:|---:|---:|---:|---|
| `/` | `0.0000` | `1420 ms` | `1.5%` | `67 ms` | **PASS** |
| `/sewa` | `0.0000` | `888 ms` | `0.0%` | `24 ms` | **PASS** |
| `/sewa/lenovo-thinkpad-l14-gen-4` | `0.0000` | `708 ms` | `0.0%` | `18 ms` | **PASS** |
| `/beli` | `0.0000` | `952 ms` | `0.3%` | `55 ms` | **PASS** |
| `/penawaran` | `0.0000` | `580 ms` | `0.0%` | `30 ms` | **PASS** |
| `/pengantaran` | `0.0000` | `676 ms` | `0.0%` | `31 ms` | **PASS** |
| `/blog` | `0.0000` | `512 ms` | `0.0%` | `24 ms` | **PASS** |
| `/blog/persiapan-sebelum-meminta-penawaran-sewa` | `0.0000` | `716 ms` | `0.0%` | `18 ms` | **PASS** |
| `/en` | `0.0000` | `1492 ms` | `1.4%` | `97 ms` | **PASS** |

- **Long Tasks Interaksi:** `count = 1`, `total = 83 ms`, `max = 83 ms` (anggaran `<= 200 ms`, tunggal `<= 100 ms` — **PASS**).
- **`reducedMotion: 'reduce'`:** **PASS** (0 animasi dekoratif berjalan).
- **Tanpa JavaScript:** **PASS** (seluruh konten reveal terlihat & foto produk menjadi tautan langsung ke detail).

---

## 4. Hasil Seluruh Gerbang Verifikasi

| Gerbang | Hasil | Rincian |
|---|---|---|
| `npm run scan:secrets` | **PASS** | 639 berkas terlacak, 0 temuan |
| `npm run check:free-stack` | **PASS** | 24 dependencies, 18 devDependencies, 11 env, 0 pelanggaran berbayar |
| `npm run check:env-names` | **PASS** | 0 kemunculan `SUPABASE_DB_URL` |
| `npm run check:routes` | **PASS** | `docs/ROUTE_INVENTORY.md` mutakhir (78 berkas rute) |
| `npm run check:admin` | **PASS** | 34 berkas rute admin + 52 Server Action terlindungi `requireAdmin()` |
| `npm run check:rpc` | **PASS** | 70/70 fungsi client-callable tertutup, 0 belum tertutup (12 internal) |
| `npm run i18n:check` | **PASS** | 14 namespace, 648 kunci publik/pengguna cocok 100% |
| `npm run lint` & `type-check` | **PASS** | 0 error, 0 warning |
| `npm run test` (Vitest) | **PASS** | **31 file tes, 180/180 tes PASS** |
| `plpgsql_check` (`xxygmrowmxiutzynbojl`) | **PASS** | **78 fungsi PL/pgSQL diperiksa, 0 error** |
| Supabase Advisors (`security` & `performance`) | **PASS** | **0 ERROR**; Security: 2 WARN anon (`check_warranty_by_serial`, `submit_contact_message`) + 69 WARN authenticated (disengaja, terdokumentasi di `docs/SECURITY.md`), 1 INFO `rls_enabled_no_policy`; Performance: 0 WARN, 26 INFO `unused_index` |
| RLS Live Rollback-Safe (`xxygmrowmxiutzynbojl`) | **PASS** | `01` (4/4), `02` (4/4), `05` (8/8), `07` (10/10), `10` (6/6), `14` (3/3), `16` (16/16), `17` (8/8), `18_zone_fee_confirmed` (6/6), `19_bilingual_content` (5/5), `0039_whatsapp_mode` (3/3) |
| E2E `lightbox.spec.ts` | **PASS** | **4/4 PASS** (mobile 390, tablet 768, desktop 1280 + Esc + focus return + axe 0 serious/critical + No-JS) |
| E2E `language-audit.spec.ts` | **PASS** | **3/3 PASS** (0 kebocoran statis ID/EN; catatan: judul pasal hukum pada `/syarat-ketentuan` & `/kebijakan-privasi` disengaja berbahasa Indonesia sebagai naskah hukum otoritatif; locale switcher mempertahankan query & hash) |
| E2E `motion-budget.spec.ts` | **PASS** | **3/3 PASS** (lihat tabel Bagian 3B) |
| Tangkapan Layar Otomatis (`docs/screenshots/`) | **PASS** | 8 WebP kurasi (`27,5 kB`–`54,8 kB`, semua `<= 250 kB`) + 16 PNG 4-lebar di `test-results/screenshots/` |

---

## 5. Daftar PENDING (Membutuhkan Akun Uji / Lingkungan Pemilik)

1. **Suite RLS Penuh via `psql` (`01`..`19` termasuk `04`/`08` yang memakai `DELETE`):**
   - Perintah: `DATABASE_URL="postgres://..." npm run db:test`
2. **E2E Terautentikasi (Admin, Unggahan 6 MB terkompresi, Pembayaran, Revalidasi):**
   - Perintah: isi `.env.test.local` (`E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`), lalu `E2E_ALLOW_WRITES=1 PLAYWRIGHT_CHANNEL=msedge npm run test:e2e`
3. **Audit Lighthouse Mobile Nyata (Target Performance ≥ 90):**
   - Perintah (arahkan TEMP ke D: jika C: penuh): `set TEMP=D:\tmp && npx lighthouse https://<url-produksi> --only-categories=performance,accessibility,best-practices,seo --preset=perf --output=html`
4. **Replay Migration dari Nol (`0001`..`0039`):**
   - Membutuhkan Docker + Supabase CLI (`supabase db reset`).
5. **Tindakan Pemilik Sebelum Go-Live:**
   - Isi produk nyata & konfirmasi biaya ongkir zona di `/admin/pengantaran`, lalu jalankan purge demo dry-run → konfirmasi (`docs/GO_LIVE_DATA.md`).
   - Pasang Google Apps Script relay (`docs/email/apps-script/README.md`) & Gmail SMTP Auth (`docs/OPERATIONS.md`).
   - Konfirmasi domain / alias dua host atau `ALLOW_ADMIN_PATH_IN_PRODUCTION=1`, Cloudflare Turnstile, serta uji unggah langsung pada Vercel Preview.

---

## 6. Risiko Tersisa & Langkah Uji Manual Singkat untuk Pemilik

- **Risiko tersisa:** Paket Vercel Hobby ditujukan untuk penggunaan non-komersial (pertimbangkan paket Pro atau host komersial saat transaksi aktif); kuota harian Gmail relay (bawaan 90/hari); seluruh zona pengantaran saat ini `fee_confirmed = false` hingga dikonfirmasi pemilik di `/admin/pengantaran`.
- **Uji manual singkat (5 menit):**
  1. **HP (390px):** Buka `/`, scroll melewati hero → bilah CTA mengambang muncul di atas bottom nav tanpa menutupi nav; buka `/sewa` → ketuk ikon perbesar foto → uji zoom ketuk 2× dan geser ke bawah untuk tutup.
  2. **Desktop:** Buka `/`, arahkan kursor pada kartu Bento Layanan (sorotan radial), klik dropdown `Layanan` di header, klik `Lihat Cepat` pada kartu produk, lalu ganti bahasa ke `EN` pada `/sewa?urut=nama` dan pastikan query tetap terjaga.
  3. **Admin:** Buka `/admin/pengantaran` (konfirmasi 1 zona), `/admin/produk` & `/admin/kategori` (isi kolom EN dengan tombol "Salin dari ID"), dan `/admin/pengaturan` (ubah mode WhatsApp `chooser` / `first` / `round_robin`).
