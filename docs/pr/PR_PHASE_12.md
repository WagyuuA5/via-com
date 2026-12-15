# PR: Phase 12 — Audit Corrections, Real Store Data, Free Stack Mode & Gmail Email Relay

- **Source branch:** `feat/phase-12-real-data-free-stack`
- **Base branch:** `feat/phase-11-motion-whatsapp-content` (integrasi akhir ke `develop` mengikuti `docs/MERGE_PLAN.md`)
- **Laporan lengkap:** [docs/REPORT_PHASE_12.md](../REPORT_PHASE_12.md)

## Ringkasan Perubahan

1. **Bagian 1 — Koreksi Audit Fase 11 (`0f30412`)**
   - Jam operasional terstruktur dwibahasa (`src/lib/operating-hours.ts`, `/admin/pengaturan`, footer, kontak, pengantaran, servis, JSON-LD) + uji kebocoran bahasa ID/EN.
   - Aktivasi Leaflet via klik/fokus + alternatif teks SSR; tinggi responsif `WizardPageSkeleton` + `min-h-screen` pada `<main>` (`CLS <= 0,02` di 360/390/768/1440 px).
   - Riwayat perbaikan migration `0034`–`0034d` di `docs/DATABASE.md`.
2. **Bagian 2 — Data Toko Nyata (`d4ad329`)**
   - Email `viacomputertangerang@gmail.com`, telepon `+62 857-1111-7108`, alamat `Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154`, migration `0035_seed_company_profile.sql`, `LocalBusiness` JSON-LD (tanpa `geo` saat koordinat kosong), tautan gratis Google Maps & OSM, dan pemilih pin koordinat di `/admin/pengaturan`.
3. **Bagian 3 — Mode Gratis (`2b72a88`)**
   - `docs/FREE_STACK.md`, `ALLOW_ADMIN_PATH_IN_PRODUCTION=1` (peringatan di `/admin/peluncuran` & `check:prelaunch`), pagar biaya CI `scripts/check-free-stack.mjs` (`npm run check:free-stack`), dan panduan keberlangsungan gratis di `docs/OPERATIONS.md`.
4. **Bagian 4 — Email Transaksional Gratis Tanpa Domain (`407e10d`)**
   - `EMAIL_PROVIDER=gmail_script|resend|log` + `GmailScriptProvider` (`quota_exceeded` -> requeue `08:00 WIB` besok), `docs/email/apps-script/Code.gs` & `README.md`, migration `0036_email_priority_cap.sql` (`priority` 1..3 + `email_daily_cap` bawaan 90), `17_email_cap.sql` (8/8 PASS), ringkasan `/admin/email`, dan panduan Gmail SMTP Auth di `docs/OPERATIONS.md`.

## Bukti Gerbang

- `npm run scan:secrets`: PASS (612 berkas, 0 temuan)
- `npm run check:free-stack`: PASS (24 deps, 18 devDeps, 11 env, 0 pelanggaran)
- `npm run i18n:check`: PASS (14 namespace, 630 kunci)
- `npm run check:admin`: PASS (34 rute + 51 Server Action)
- `npm run check:rpc`: PASS (68/68 client-callable tertutup)
- `npm run check:env-names` & `npm run check:routes`: PASS (78 rute)
- `npm run lint` & `npm run type-check`: PASS (0 error, 0 warning)
- `npm run test`: PASS (28/28 berkas, 169/169 tes)
- `npm run build`: PASS (141/141 SSG, `/penawaran` 135 kB, `/admin` 107 kB)
- Supabase `xxygmrowmxiutzynbojl`: `17_email_cap.sql` 8/8 PASS, `plpgsql_check` 0 error, Advisors 0 ERROR.
