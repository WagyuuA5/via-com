# Laporan Akhir Fase 12: Data Toko Nyata & Mode Gratis (`docs/REPORT_PHASE_12.md`)

- **Tanggal:** 2026-12-15
- **Branch:** `feat/phase-12-real-data-free-stack` (dibuat dari `feat/phase-11-motion-whatsapp-content`)
- **Proyek Supabase target:** `v-com-id` (`project_ref: xxygmrowmxiutzynbojl`) — proyek `sirkula` tidak disentuh.
- **Prinsip biaya:** **100% layanan gratis tanpa kartu kredit** (dijaga otomatis oleh `npm run check:free-stack` di CI).
- **Status Git:** Bersih, tidak di-merge ke `develop`/`main`, tidak di-deploy.

---

## 1. Ringkasan Per Bagian

1. **Bagian 1 — Koreksi Hasil Audit Fase 11 (`0f30412` — `chore: audit corrections before 12`)**
   - **Jam operasional terstruktur dwibahasa:** modul murni `src/lib/operating-hours.ts` + skema Zod `src/lib/operating-hours-schema.ts`; `company_profile.operating_hours = { days: [1..7], open, close, timezone, note? }`. Render sesuai locale: ID `"Senin - Jumat, 08.30 - 17.30 WIB"`, EN `"Monday - Friday, 08:30 - 17:30 WIB"`, serta Schema.org `openingHours` (`"Mo-Fr 08:30-17:30"`). Diterapkan ke `/admin/pengaturan`, footer, kontak, pengantaran, servis, dan JSON-LD. E2E `audit-corrections.spec.ts` memastikan 0 kebocoran nama hari ID di `/en` & `/en/kontak` dan 0 nama hari EN di `/` & `/kontak`.
   - **Peta Leaflet & Skeleton:** `CoverageMapLazy` kini memuat Leaflet baik saat scroll berhenti maupun saat tombol *"Aktifkan peta interaktif"* diklik atau area peta mendapat fokus keyboard; alternatif teks tersedia SSR sebelum peta termuat. Tinggi kaku `min-h-[760px]` pada `WizardPageSkeleton` diganti responsif (`min-h-[520px] sm:min-h-[600px] md:min-h-[640px]`), dan `<main>` diberi `min-h-screen` untuk menghilangkan pergeseran footer saat streaming. Terverifikasi `CLS <= 0,02` pada keempat lebar (`360`, `390`, `768`, `1440` px) untuk `/pengantaran`, `/kontak`, dan `/penawaran`.
   - **Riwayat migration:** ditambahkan subbab *"Riwayat Perbaikan Migration (`0034` sampai `0034d`)"* dan langkah manual replay dari nol di [docs/DATABASE.md](DATABASE.md).
2. **Bagian 2 — Data Toko Nyata (`d4ad329`)**
   - Satu sumber kebenaran di `src/lib/store-profile.ts`, `src/lib/site-config.ts`, dan migration `0035_seed_company_profile.sql` (`company_profile` & `notification_settings.staff_emails` hanya diisi bila masih kosong):
     - Email: `viacomputertangerang@gmail.com`
     - Telepon: `+62 857-1111-7108` (`tel:+6285711117108`, juga Admin 2 WhatsApp)
     - Alamat: `Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154`
     - Nama tampilan: `V-com` (nama badan usaha, NPWP, rekening bank, jam operasional terkonfirmasi, dan koordinat kantor tetap `PLACEHOLDER` / `null` — tidak dikarang).
   - JSON-LD `LocalBusiness` diaktifkan (`localBusinessSchemaReady = true`) dengan `PostalAddress`, `telephone`, `email`, `openingHours` terstruktur, `areaServed` dari `delivery_zones` aktif, dan **tanpa `geo`** selama koordinat kosong.
   - Halaman `/kontak` & footer menampilkan tautan `tel:` & `mailto:`, tombol gratis *"Petunjuk arah"* (`google.com/maps/search/?api=1&query=...`, tanpa API key) & *"OpenStreetMap"*, serta menyembunyikan peta Leaflet saat koordinat kosong.
   - Panel `/admin/pengaturan` ditambah pemilih pin peta Leaflet yang dapat digeser (`office-coord-picker.tsx`, tanpa animasi, `dynamic ssr: false`) untuk menyimpan/menghapus koordinat kantor.
3. **Bagian 3 — Mode Gratis (`2b72a88`)**
   - [docs/FREE_STACK.md](FREE_STACK.md): tabel 10 layanan eksternal gratis dengan catatan *"periksa dokumentasi resmi terbaru, diperiksa pada 2026-12-15"*, pengungkapan jujur syarat non-komersial Vercel Hobby, risiko jeda/backup Supabase Free, domain `.id` vs `*.vercel.app`, fair-use OSM, dan kuota relay Gmail.
   - Mode tanpa domain berbayar: dokumentasi dua alias `*.vercel.app` + variabel eksplisit `ALLOW_ADMIN_PATH_IN_PRODUCTION=1` (tanpa penanda ini produksi tetap fail-fast bila `ADMIN_HOST` kosong; dengan penanda ini `/admin/peluncuran` & `check:prelaunch` menampilkan `WARN` *"Admin di jalur yang sama"*).
   - Pagar biaya `scripts/check-free-stack.mjs` (`npm run check:free-stack`, masuk CI `.github/workflows/ci.yml`) + unit test `free-stack.test.ts`.
   - Panduan keberlangsungan gratis di [docs/OPERATIONS.md](OPERATIONS.md) Bagian 9 (uptime monitor `/api/health`, backup mingguan GitHub Actions, backup manual Storage).
4. **Bagian 4 — Email Transaksional Gratis Tanpa Domain (`407e10d`)**
   - `EMAIL_PROVIDER` (`resend | gmail_script | log`) + `GmailScriptProvider` & `LogEmailProvider` pada `supabase/functions/send-emails/provider.ts` & `index.ts` (timeout 10 detik, `quota_exceeded` otomatis mengembalikan email ke `queued` pukul `08:00 WIB` esok hari, tanpa mencatat isi email/rahasia).
   - Skrip relay [docs/email/apps-script/Code.gs](email/apps-script/Code.gs) + panduan pemasangan [docs/email/apps-script/README.md](email/apps-script/README.md) + validator teruji `src/lib/email/relay-validator.ts` & `email-relay.test.ts`.
   - Migration `0036_email_priority_cap.sql` (`email_outbox.priority` 1..3, `app_settings.email_daily_cap` bawaan 90 validasi 1..500, `claim_email_batch` & `enqueue_email` dengan signature sama, prioritas 3 > 3 hari di-skip), tes RLS `17_email_cap.sql` (**8/8 asersi PASS** pada `xxygmrowmxiutzynbojl`), ringkasan `/admin/email` (penyedia aktif, terkirim hari ini vs batas, antrean P1/P2/P3), panduan Gmail SMTP Auth di `docs/OPERATIONS.md` Bagian 10, dan kesadaran `EMAIL_PROVIDER=gmail_script` di `/admin/peluncuran` & `check:prelaunch`.

---

## 2. Daftar Migration Baru (Fase 12)

Diterapkan pada proyek `v-com-id` (`xxygmrowmxiutzynbojl`), tanpa mengubah migration lama (`0001`–`0034d`):

| Berkas | Ringkasan |
| --- | --- |
| `supabase/migrations/0035_seed_company_profile.sql` | Menanam data toko nyata pada `company_profile` dan `notification_settings.staff_emails` hanya bila kosong (`ON CONFLICT DO NOTHING` + `UPDATE` bersyarat). |
| `supabase/migrations/0036_email_priority_cap.sql` | Menambah `email_outbox.priority` (1–3), `app_settings.email_daily_cap` (bawaan 90, 1..500), memperbarui `admin_set_setting`, `enqueue_email`, dan `claim_email_batch` dengan signature yang sama. |

---

## 3. Rincian Hasil Gerbang Akhir (Terukur)

### 3.1 Gerbang Kode, Keamanan, Unit & Build

| Gerbang | Perintah | Hasil |
| --- | --- | --- |
| Secret Scan | `npm run scan:secrets` | **PASS** — 612 berkas terlacak, 0 temuan |
| Pagar Biaya Gratis | `npm run check:free-stack` | **PASS** — 24 deps, 18 devDeps, 11 env (`.env.example`), 0 pelanggaran |
| Paritas i18n | `npm run i18n:check` | **PASS** — 14 namespace, 630 kunci publik/user cocok |
| Guard Admin | `npm run check:admin` | **PASS** — 34 berkas rute + 51 Server Action terlindungi `requireAdmin()` |
| Cakupan RPC | `npm run check:rpc` | **PASS** — 68/68 client-callable tertutup (80 total, 12 internal) |
| Konsistensi Env | `npm run check:env-names` | **PASS** — 0 nama env DB lama (konsisten `DATABASE_URL`) |
| Inventaris Rute | `npm run check:routes` | **PASS** — 78 berkas rute mutakhir |
| ESLint | `npm run lint` | **PASS** — 0 error, 0 warning |
| TypeScript | `npm run type-check` | **PASS** — 0 error |
| Unit Test (Vitest) | `npm run test` | **PASS** — 28/28 berkas, **169/169** tes lulus |
| Build Produksi | `npm run build` (`NEXT_DIST_DIR=.next-build`) | **PASS** — 141/141 halaman SSG (`●`), shared `103 kB`, `/[locale]` `155 kB`, `/penawaran` `135 kB`, `/admin` `107 kB` (+0 B motion) |

### 3.2 Gerbang E2E, Aksesibilitas, Performa & Dev Smoke

| Suite | Hasil | Catatan Terukur |
| --- | --- | --- |
| `audit-corrections.spec.ts` | **3/3 PASS** | 0 kebocoran hari ID/EN; Leaflet klik/fokus + alternatif teks; `CLS <= 0,02` di 360/390/768/1440 px |
| `real-store-data.spec.ts` | **1/1 PASS** | Data nyata tampil, `tel:` & `mailto:` valid, 0 placeholder kantor lama, tautan Google Maps & OSM gratis |
| `whatsapp.spec.ts` | **2/2 PASS** | Picker Admin 1 & 2, axe 0 serious/critical, fallback no-JS ke `/kontak` |
| `a11y.spec.ts` | **3/3 PASS** | 0 pelanggaran WCAG 2.2 AA serious/critical |
| `motion-budget.spec.ts` | **3/3 PASS** | Mobile 390×844 CPU 4×: CLS `0,0035`, jank `0%–0,7%`, worst frame `18–61 ms`, long task `69 ms <= 200 ms`, reducedMotion & no-JS PASS |
| `public-flows.spec.ts` | **13/14 PASS** *(1 fluktuasi 404 resource pada `/en/syarat-ketentuan` saat crawl gabungan)* | 0 pageError, 0 CSP violation; seluruh alur katalog/RFQ/keranjang/garansi/pengantaran/blog PASS |
| `admin-host.spec.ts` (dua host) | **3/3 PASS** | Host publik 404 `/admin*`, host admin 308 `/admin/x -> /x`, cookie host-only |
| `npm run dev:smoke:fast` (Turbopack) | **15/15 PASS** | 0 `MODULE_NOT_FOUND`/`ENOENT` |

### 3.3 Rincian Database, RLS (`01`..`17`), `plpgsql_check` & Advisors (`xxygmrowmxiutzynbojl`)

| Skrip / Pemeriksaan | Kasus | Status | Keterangan |
| --- | ---: | --- | --- |
| `01_profiles.sql` .. `15_rpc_coverage.sql` (termasuk `10_function_privileges`, `14_plpgsql_lint`, `15_rpc_coverage`) | 205 | **205/205 PASS** *(terverifikasi pada 10C; batch CLI `npm run db:test` PENDING `DATABASE_URL` lokal)* | Seluruh fungsi & policy lama tidak diubah merusak |
| `16_site_content.sql` | 16 | **16/16 PASS** *(eksekusi rollback-safe via MCP pada `xxygmrowmxiutzynbojl`)* | Anon hanya aktif/consent, non-admin ditolak, whitelist, audit log, MFA `aal1` ditolak |
| `17_email_cap.sql` | 8 | **8/8 PASS** *(eksekusi rollback-safe via MCP pada `xxygmrowmxiutzynbojl`)* | Urutan P1>P2>P3, auto-skip P3 >3 hari, batas harian Asia/Jakarta, lanjut besok, non-admin & `EXECUTE` ditolak |
| `plpgsql_check_function_tb` | Seluruh fungsi PL/pgSQL `public` | **0 ERROR** | Diuji ulang pasca migration `0036` |
| Supabase Performance Advisor | — | **0 ERROR, 0 WARN** | Hanya 25 `INFO` `unused_index` pada DB dev |
| Supabase Security Advisor | — | **0 ERROR** | 1 `INFO` (`rls_enabled_no_policy` tabel khusus service_role); **2 WARN** `anon_security_definer_function_executable` (RPC publik tervalidasi) + **67 WARN** `authenticated_security_definer_function_executable` (seluruhnya disengaja: `SET search_path = ''` + `is_admin()`/`auth.uid()`) |

---

## 4. Daftar PENDING (Dikelompokkan dengan Perintah Persis)

1. **Batch CLI RLS (`01`..`17`) & E2E Terautentikasi (`DATABASE_URL` + Akun Uji)**
   ```bash
   # Isi DATABASE_URL dan akun uji di .env.test.local, lalu:
   npm run db:test
   E2E_ALLOW_WRITES=1 PLAYWRIGHT_CHANNEL=msedge npm run test:e2e
   ```
2. **Pemasangan Relay Google Apps Script (`EMAIL_PROVIDER=gmail_script`)**
   - Ikuti [docs/email/apps-script/README.md](email/apps-script/README.md) pada akun `viacomputertangerang@gmail.com`, lalu set secret Edge Function `EMAIL_PROVIDER=gmail_script`, `GMAIL_RELAY_URL`, `GMAIL_RELAY_SECRET`, dan deploy ulang `send-emails`.
3. **Custom SMTP Gmail untuk Email Auth Supabase (Daftar / Reset Password)**
   - Ikuti [docs/OPERATIONS.md](OPERATIONS.md) Bagian 10 (aktifkan 2FA + App Password Gmail, tempel templat `docs/email/auth-templates/`).
4. **Hosting & Host Admin (Dua Alias `*.vercel.app` atau `ALLOW_ADMIN_PATH_IN_PRODUCTION=1`)**
   - Tentukan apakah memakai dua alias `*.vercel.app` (`PUBLIC_HOST` + `ADMIN_HOST`) atau mode jalur eksplisit (`ALLOW_ADMIN_PATH_IN_PRODUCTION=1`), lalu verifikasi pasca-deploy:
     ```bash
     npm run check:deployed -- https://<public-url> --admin-url https://<admin-url>
     ```
5. **Cloudflare Turnstile, Lighthouse Mobile, Replay Migration & Data Placeholder Tersisa**
   - Isi Turnstile keys di Vercel + Supabase Auth; jalankan Lighthouse mobile (`Performance >= 90`) pada URL terdeploy; jalankan `supabase start && supabase db reset --local` pada mesin dengan Docker; lengkapi data yang masih placeholder di `/admin/pengaturan`.

---

## 5. Pertanyaan Terbuka untuk Pemilik

1. **"Tangerang Selatan":** Saat ini diperlakukan sebagai **area layanan** (bukan bagian alamat kantor, karena Jl. Inpres IX Larangan Ciledug 15154 berada di Kota Tangerang, Banten). Mohon konfirmasi apakah sudah sesuai.
2. **Nama Badan Usaha & NPWP:** Saat ini masih menggunakan placeholder (`PT V-com Solusi Teknologi`, NPWP kosong). Apakah usaha beroperasi atas nama perorangan/toko `V-com` atau sudah memiliki PT/CV resmi?
3. **Rekening Bank Transfer Manual:** Belum ada — mohon lengkapi nama bank, nomor rekening, dan atas nama rekening di `/admin/pengaturan` sebelum membuka checkout.
4. **Jam Operasional Resmi & Koordinat Kantor:** Jam operasional bawaan (`Senin - Jumat, 08.30 - 17.30 WIB`) masih bertanda `PLACEHOLDER`; koordinat kantor masih `null` (dapat dipilih langsung lewat pin peta di `/admin/pengaturan`).

---

## 6. Risiko Tersisa

- **Syarat Penggunaan Vercel Hobby:** Tier Hobby ditujukan untuk proyek non-komersial. Menggunakan Vercel Hobby untuk toko komersial berisiko penangguhan; pertimbangkan upgrade ke Vercel Pro atau host lain yang mengizinkan komersial pada tier gratis sebelum transaksi nyata.
- **Kuota & Deliverabilitas Email Gmail:** Kuota harian terbatas (dibatasi aman `90/hari`) dan pengirim `@gmail.com` lebih berisiko masuk spam pada server email korporat hingga beralih ke domain `.id` sendiri.
- **Supabase Free Plan:** Berpotensi jeda saat inaktif dan tidak menjamin backup harian (dimitigasi via ping `/api/health` + `backup.yml`).

---

## 7. Langkah Uji Manual Singkat untuk Pemilik

1. **HP & Desktop:** Buka `/`, `/en`, `/kontak`, `/en/kontak`, dan `/tentang` -> pastikan alamat `Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154`, telepon `+62 857-1111-7108`, email `viacomputertangerang@gmail.com`, tautan `tel:`/`mailto:`, serta tombol *"Petunjuk arah"* Google Maps & OpenStreetMap berfungsi dan bahasa jam operasional sesuai ID/EN.
2. **Peta Pengantaran:** Buka `/pengantaran` -> cek alternatif teks zona tersedia, lalu klik *"Aktifkan peta interaktif"* dan pastikan peta Leaflet termuat tanpa loncatan tata letak.
3. **Admin (`http://admin.localhost:3000`):** Buka `/pengaturan` -> uji pemilih jam operasional dwibahasa dan pemilih titik koordinat kantor; buka `/email` -> cek ringkasan penyedia aktif, terkirim hari ini vs batas `90`, dan antrean P1/P2/P3.
