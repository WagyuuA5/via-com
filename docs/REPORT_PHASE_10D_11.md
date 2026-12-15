# Laporan Gabungan: Fase 10D, Stabilitas Dev, dan Fase 11 (`docs/REPORT_PHASE_10D_11.md`)

- **Tanggal:** 2026-12-14
- **Branch:** `feat/phase-11-motion-whatsapp-content` (dibuat dari `feat/phase-10d-admin-host`)
- **Proyek Supabase target:** `v-com-id` (`project_ref: xxygmrowmxiutzynbojl`) — proyek `sirkula` tidak disentuh.
- **Status Git:** Bersih, tidak di-merge ke `develop`/`main`, tidak di-deploy.

---

## 1. Ringkasan Eksekutif

Laporan ini menyatukan hasil implementasi dan verifikasi terukur dari tiga rangkaian pekerjaan:

1. **Fase 10D — Pemisahan Host Admin (`feat/phase-10d-admin-host`)**
   - Pemisahan penuh host publik (`v-com.id`) dan host admin (`admin.v-com.id`) melalui `src/lib/surface.ts`, `src/lib/security-headers.ts`, dan `src/middleware.ts`.
   - Rute `/admin*` pada host publik mengembalikan `404`; rute publik pada host admin mengembalikan `404`; `/admin/x` di host admin diarahkan `308` ke `/x`; login khusus **V-com Admin** berbahasa Indonesia dengan cookie *host-only*.
2. **Stabilitas Lingkungan Dev & Optimasi Kecepatan (Bagian 0)**
   - Isolasi `NEXT_DIST_DIR` (`.next`, `.next-build`, `.next-e2e`, `.next-e2e-host`, `.next-dev-smoke`, `.next-dev-smoke-turbo`).
   - Pemecahan pesan i18n `src/messages/{id,en}.json` menjadi 15 berkas per namespace (`src/messages/{id,en}/*.json`) + `ClientMessagesProvider` per rute (mengurangi muatan pesan klien di `/` sebesar **-95%**, di `/admin` sebesar **-98%**).
   - Muat malas (`next/dynamic`) untuk `CartMiniSheet`, `UserMobileMenu`, `LocaleSwitcher`, `WhatsAppContactPicker`, dan `AnnouncementBar`, serta penghapusan impor `zod` tak sengaja dari `src/features/rfq/utils.ts` (menurunkan `/penawaran` menjadi **135 kB**).
   - Adopsi **Turbopack** (`next dev --turbopack`) sebagai `npm run dev` default (dengan cadangan `dev:webpack`), penambahan `dev:timing`, `dev:prewarm`, dan perluasan `npm run doctor`.
3. **Fase 11A — Sistem Animasi Sisi Pelanggan & Skeleton**
   - Token gerak terpusat (`src/styles/motion.css`, hanya dimuat di layout pelanggan — **0 B** di bundel `/admin`) dan komponen ringan di `src/components/motion/` (`MotionProvider` dengan deteksi `prefers-reduced-motion` dan `data-motion="lite"`, `Reveal`, `RevealGroup`, `CountUp`, `Marquee`, `ScrollHeader`, `ScrollProgress`, `RouteProgress`, `SuccessCheck`).
   - Skeleton `loading.tsx` yang meniru dimensi akhir untuk rute dinamis dan katalog.
   - Terverifikasi pada HP 390×844 CPU 4× (`tests/perf/motion-budget.spec.ts`): CLS **0,0035** (`<= 0,02`), jank **0%–0,3%** (`<= 5%`), frame terburuk **7–48 ms** (`< 100 ms`), long task interaksi **0 ms** (`<= 200 ms`).
4. **Fase 11B — Kontak WhatsApp Click-to-Chat Terpadu**
   - Modul murni `src/lib/whatsapp.ts` (tanpa dependensi berat) + skema Zod server `src/lib/whatsapp-schema.ts`.
   - Cadangan awal nyata: **Admin 1** (`+62 856-9454-0860`) dan **Admin 2** (`+62 857-1111-7108`).
   - Satu komponen `WhatsAppContactButton` + `WhatsAppContactPicker` (popover/bottom sheet, memori pilihan terakhir di `localStorage`, fallback tanpa JS ke `/kontak`, `contactPoint` pada JSON-LD `Organization`), menghapus seluruh tautan `wa.me` manual yang tersebar.
   - Pengaturan admin `app_settings.whatsapp_contacts` (`0032_whatsapp_setting.sql`) di `/admin/pengaturan`.
5. **Fase 11C — Kendali Konten Situs di Admin (`/admin/konten`)**
   - Database CMS (`0033`–`0034d`): `site_content_blocks` (`home_hero`, `announcement_bar`), `faqs`, `client_logos`, `testimonials` (constraint `consent_confirmed = true`), `products.is_featured`/`featured_order`, bucket publik `site-assets` (PNG/JPG/WebP <= 2 MB, SVG ditolak), 8 RPC `SECURITY DEFINER`, policy `SELECT` terpisah `TO anon` vs `TO authenticated`, dan tes RLS `16_site_content.sql` (16/16 PASS).
   - Sisi pelanggan memakai cache bertag (`unstable_cache` + `revalidateTag("site-content")`), rute publik tetap SSG (`●`, 141 halaman statis), fallback otomatis EN -> ID, dan menyembunyikan slot klien/testimoni bila kosong.
   - Panel `/admin/konten` tanpa animasi, dilindungi `requireAdmin()`, terhubung ke sidebar dan cek informatif `/admin/peluncuran`.

---

## 2. Daftar Migration Baru (Fase 11)

Semua diterapkan pada proyek `v-com-id` (`xxygmrowmxiutzynbojl`), tanpa mengubah migration lama (`0001`–`0031`):

| Berkas | Ringkasan |
| --- | --- |
| `supabase/migrations/0032_whatsapp_setting.sql` | Memperluas `app_settings_allowed_keys_chk` & `admin_set_setting` dengan kunci publik `whatsapp_contacts` + seed Admin 1 & Admin 2. |
| `supabase/migrations/0033_site_content_tables.sql` | Tabel `site_content_blocks`, `faqs`, `client_logos`, `testimonials`, kolom `products.is_featured` & `featured_order`, bucket `site-assets` + policy Storage. |
| `supabase/migrations/0034_site_content_rpcs.sql` | 8 RPC `SECURITY DEFINER` (`SET search_path = ''`, `is_admin()`, audit log) + soft-delete `archived_at`. |
| `supabase/migrations/0034d_fix_anon_select_policies.sql` | Memisahkan policy `SELECT` `TO anon` (tanpa `is_admin()`) dan `TO authenticated` agar peran `anon` tidak terkena `42501`. |

---

## 3. Struktur Berkas Utama yang Ditambahkan/Diubah

- **Dev & Diagnosis:** `scripts/dev-timing.mjs`, `scripts/dev-prewarm.mjs`, `scripts/dev-doctor.mjs`, `scripts/dev-smoke.mjs`, `docs/DEV.md`
- **i18n Per Namespace:** `src/messages/{id,en}/*.json` (15 berkas per bahasa), `src/lib/i18n/messages.ts`, `src/components/providers/client-messages-provider.tsx`, `scripts/check-i18n-parity.mjs`
- **Sistem Gerak & Skeleton (Pelanggan Saja):** `src/styles/motion.css`, `src/components/motion/*`, `src/components/user/page-skeletons.tsx`, `src/app/[locale]/(user)/**/loading.tsx`, `tests/perf/motion-budget.spec.ts`, `docs/MOTION.md`
- **WhatsApp Terpadu:** `src/lib/whatsapp.ts`, `src/lib/whatsapp-schema.ts`, `src/components/user/whatsapp-contacts-context.tsx`, `src/components/user/whatsapp-contact-button.tsx`, `src/components/user/whatsapp-contact-picker.tsx`, `src/features/admin/components/whatsapp-contacts-settings.tsx`, `tests/e2e/whatsapp.spec.ts`
- **CMS Konten Situs:** `src/lib/site-content.ts`, `src/components/user/announcement-bar.tsx`, `src/features/admin/schemas-11c.ts`, `src/features/admin/actions-11c.ts`, `src/features/admin/queries-11c.ts`, `src/features/admin/components/site-content-manager.tsx`, `src/app/(admin)/admin/konten/page.tsx`, `supabase/tests/rls/16_site_content.sql`

---

## 4. Tabel Angka Performa (Sebelum / Sesudah)

### 4.1 Kecepatan `next dev` (Bagian 0 — `scripts/dev-timing.mjs`)

| Metrik | Sebelum (Webpack) | Sesudah (Turbopack) | Perubahan |
| --- | ---: | ---: | ---: |
| Server Ready | 10,9 s | **2,9 s** | **-73%** |
| Kompilasi dingin `/` | 30,9 s | **8,2 s** | **-73%** |
| Kompilasi hangat `/` | 14,0 s | **0,94 s** | **-93%** |
| Total 7 rute utama | 5 m 32 s | **36 s** | **-89%** |
| Peringatan `Serializing big strings` (dev) | 2 peringatan (116 & 272 kiB) | **0** | Hilang di dev |

### 4.2 Muatan Pesan i18n Klien & Ukuran Bundel Produksi (`npm run build`)

| Rute / Metrik | Sebelum Fase 11 | Sesudah Fase 11 | Target / Catatan |
| --- | ---: | ---: | --- |
| Pesan i18n klien `/` | 40.235 B | **2.007 B** | **-95%** |
| Pesan i18n klien `/admin` | 40.235 B | **733 B** | **-98%** |
| First Load JS shared by all | 103 kB | **103 kB** | +0 kB (batas <= +12 kB) |
| `/[locale]` (beranda, `●` SSG) | 147 kB | **155 kB** | +8 kB total (termasuk motion + WA terpadu) |
| `/[locale]/penawaran` (`●` SSG) | 161 kB (sempat naik) | **135 kB** | **PASS (< 160 kB)** setelah cabut `zod` dari `rfq/utils.ts` |
| `/[locale]/blog` (`●` SSG) | 121 kB | **122 kB** | +1 kB |
| `/[locale]/pengantaran` (`●` SSG) | 154 kB | **154 kB** | +0 kB |
| `/admin` (`ƒ` Dynamic) | 107 kB | **107 kB** | **+0 B** (0 impor motion/CSS gerak di admin) |
| `/admin/konten` (`ƒ` Dynamic) | *(baru)* | **152 kB** | Tanpa animasi |
| Jumlah halaman statis SSG | 141 | **141** | Seluruh rute publik tetap statis (`●`) |

### 4.3 Anggaran Gerak Mobile 390×844, CPU 4× (`tests/perf/motion-budget.spec.ts`)

| Rute | CLS (<= 0,02) | LCP (ms) | Jank >33ms (<= 5%) | Frame Terburuk (< 100ms) |
| --- | ---: | ---: | ---: | ---: |
| `/` | 0,0035 | 504 ms | 0,0% | 18 ms |
| `/sewa` | 0,0035 | 688 ms | 0,0% | 12 ms |
| `/sewa/lenovo-thinkpad-l14-gen-4` | 0,0035 | 436 ms | 0,0% | 12 ms |
| `/beli` | 0,0035 | 640 ms | 0,0% | 7 ms |
| `/penawaran` | 0,0035 | 396 ms | 0,0% | 7 ms |
| `/pengantaran` | 0,0035 | 536 ms | 0,3% | 48 ms |
| `/blog` | 0,0035 | 384 ms | 0,0% | 12 ms |
| `/blog/persiapan-sebelum-meminta-penawaran-sewa` | 0,0035 | 452 ms | 0,0% | 12 ms |
| `/en` | 0,0035 | 632 ms | 0,0% | 24 ms |

- **Long task selama 5 interaksi klik + scroll:** `0` task, total `0 ms`, maks `0 ms` (target `<= 200 ms`).
- **`reducedMotion: 'reduce'`:** 0 animasi dekoratif aktif (**PASS**).
- **JavaScript dimatikan:** seluruh konten reveal tetap terlihat (**PASS**).

---

## 5. Hasil Seluruh Gerbang Akhir (Terukur)

| Gerbang | Perintah | Hasil |
| --- | --- | --- |
| Secret Scan | `npm run scan:secrets` | **PASS** — 592 berkas terlacak, 0 temuan |
| Paritas i18n | `npm run i18n:check` | **PASS** — 14 namespace, 630 kunci publik/user cocok |
| Guard Admin | `npm run check:admin` | **PASS** — 34 berkas rute + 51 Server Action terlindungi `requireAdmin()` |
| Cakupan RPC | `npm run check:rpc` | **PASS** — 68/68 client-callable tertutup (80 total, 12 internal) |
| Konsistensi Env | `npm run check:env-names` | **PASS** — 0 nama env DB lama (konsisten `DATABASE_URL`) |
| Inventaris Rute | `npm run check:routes` | **PASS** — 78 berkas rute mutakhir |
| ESLint | `npm run lint` | **PASS** — 0 error, 0 warning |
| TypeScript | `npm run type-check` | **PASS** — 0 error |
| Unit Test (Vitest) | `npm run test` | **PASS** — 24/24 berkas, **153/153** tes lulus |
| Build Produksi | `npm run build` | **PASS** — 141/141 halaman statis SSG, `/penawaran` 135 kB, `/admin` 107 kB |
| E2E Publik + Axe + WA + Perf | `playwright test public-flows a11y whatsapp motion-budget` | **PASS** — **22/22** lulus (0 CSP violation, 0 axe serious/critical) |
| E2E Dua Host (10D) | `E2E_TWO_HOST=1 playwright test admin-host.spec.ts` | **PASS** — **3/3** lulus |
| Dev Smoke (Webpack) | `npm run dev:smoke` | **PASS** — **15/15** lulus (0 `MODULE_NOT_FOUND`/`ENOENT`) |
| Dev Smoke (Turbopack) | `npm run dev:smoke:fast` | **PASS** — **15/15** lulus |
| RLS `16_site_content.sql` | `execute_sql` rollback-safe pada `xxygmrowmxiutzynbojl` | **PASS** — **16/16** asersi lulus |
| `plpgsql_check` | `extensions.plpgsql_check_function_tb` pada `xxygmrowmxiutzynbojl` | **PASS** — **0** error pada seluruh fungsi PL/pgSQL `public` |
| Supabase Advisors | `get_advisors` (`security` & `performance`) pada `xxygmrowmxiutzynbojl` | **PASS** — 0 ERROR; Performance 0 WARN; Security hanya WARN `SECURITY DEFINER` yang disengaja |

---

## 6. Daftar PENDING (Dikelompokkan dengan Perintah Persis)

1. **Akun Uji & `DATABASE_URL` Lokal**
   - Menjalankan seluruh skrip RLS `01`..`16` secara batch via CLI (`16_site_content.sql` sudah lulus 16/16 via MCP, dan `01`..`15` sudah lulus 205/205 pada Fase 10C):
     ```bash
     # Pastikan DATABASE_URL terisi di .env.test.local
     npm run db:test
     ```
   - E2E terautentikasi (admin mengubah teks hero/FAQ -> verifikasi di situs publik tanpa build ulang, akses admin, revalidasi):
     ```bash
     # Pastikan akun uji terisi di .env.test.local
     E2E_ALLOW_WRITES=1 PLAYWRIGHT_CHANNEL=msedge npm run test:e2e
     ```
2. **Domain Nyata & Deploy (Vercel + DNS + Supabase Redirect URLs)**
   - Pasang `PUBLIC_HOST=v-com.id`, `ADMIN_HOST=admin.v-com.id`, `NEXT_PUBLIC_SITE_URL=https://v-com.id`, `WARRANTY_HASH_SALT` (>= 32 karakter) di Vercel; daftarkan Redirect URLs `https://admin.v-com.id/**` di Supabase Auth; lalu verifikasi pasca-deploy:
     ```bash
     npm run check:deployed -- https://v-com.id --admin-url https://admin.v-com.id
     ```
3. **Lighthouse Mobile (Target Performance >= 90)**
   - Jalankan pada URL produksi/preview (atau setelah ruang disk `C:`/`TEMP` longgar):
     ```bash
     npx lighthouse https://v-com.id --preset=perf --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo
     ```
4. **Email Transaksional & Edge Functions Live**
   - Isi `RESEND_API_KEY`, `EMAIL_CRON_SECRET`, `ADMIN_URL`, konfigurasi Vault + `pg_cron`, DNS SPF/DKIM/DMARC sesuai `docs/OPERATIONS.md`, dan uji live JWT `aal2` untuk `admin-user-actions`.
5. **Data Toko Nyata & Konten Legal**
   - Ganti penanda `PLACEHOLDER` di `/admin/pengaturan` & `src/lib/site-config.ts`, hapus data demo via `/admin/peluncuran`, tinjau halaman legal & kebijakan privasi.
6. **Cloudflare Turnstile & Replay Migration dari Nol**
   - Isi `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`, aktifkan CAPTCHA Supabase Auth, dan jalankan `supabase start && supabase db reset` di lingkungan Docker/staging.

---

## 7. Risiko Tersisa

- Ruang disk drive `C:` sangat rendah (< 1 GB) dapat mengganggu cache alat lokal & browser; arahkan `TEMP`/`TMP` ke drive `D:` atau bersihkan disk `C:`.
- Advisori `postcss <= 8.5.22` bawaan `next@15.5.29` (build-time only; perbaikan memerlukan upgrade mayor `next@16`).
- Supabase Free plan dapat pause bila inaktif ~7 hari dan tidak memiliki backup harian otomatis — rencanakan upgrade ke Pro + aktifkan `backup.yml` saat go-live.

---

## 8. Panduan Uji Manual Singkat untuk Pemilik

1. **HP (390×844 / ponsel nyata):**
   - Buka `/` -> scroll penuh ke bawah (cek animasi halus tanpa loncatan tata letak).
   - Ketuk tombol WhatsApp melayang (FAB) -> pilih **Admin 1** / **Admin 2** -> pastikan membuka `wa.me/6285694540860` atau `wa.me/6285711117108` dengan pesan kontekstual.
   - Uji `/sewa`, `/penawaran` (ganti langkah wizard), dan `/pengantaran` (cek jangkauan).
2. **Desktop (1440×900):**
   - Uji hover kartu produk, buka mini-cart Sheet, buka/tutup Accordion FAQ, dan uji ganti bahasa ID <-> EN.
   - Aktifkan *Reduce Motion* di OS -> pastikan animasi dekoratif berhenti total.
3. **Panel Admin (`npm run dev:two-host` -> `http://admin.localhost:3000`):**
   - Buka **Konten Situs** (`/konten`): ubah judul Hero atau tambah 1 FAQ, simpan, lalu muat ulang `/` -> pastikan perubahan tampil tanpa build ulang.
   - Buka **Pengaturan** (`/pengaturan`): cek daftar Kontak WhatsApp Admin 1 & Admin 2, klik **Uji buka WhatsApp**.
   - Buka **Kesiapan Launch** (`/peluncuran`): tinjau daftar cek sebelum go-live.
