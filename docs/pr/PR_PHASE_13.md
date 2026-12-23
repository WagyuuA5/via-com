# PR Summary — Phase 13 (`feat/phase-13-premium-polish`)

## Ringkasan Perubahan
- **Bagian 0 (Koreksi Audit):** Menambahkan `public/favicon.ico` (memperbaiki 404 resource), memperbaiki hidrasi `LocaleSwitcher` (crawl 27 rute 3/3 hijau), serta menambah `scripts/list-definer-functions.mjs` dan inventaris 79 fungsi `SECURITY DEFINER` di `docs/SECURITY.md`.
- **Bagian 1 (Transisi Data Nyata):** Migration `0037_zone_fee_confirmed.sql`, UI konfirmasi ongkir per zona/kota di `/admin/pengantaran`, cek `/admin/peluncuran`, RLS `18_zone_fee_confirmed.sql` (6/6 PASS), hook `FORCE_EMPTY_DATA` (non-prod only), `docs/GO_LIVE_DATA.md`, dan `docs/DATA_ENTRY_GUIDE.md`.
- **Bagian 2 (Unggahan Produksi):** `serverActions.bodySizeLimit: "4mb"`, batas unggahan `src/lib/upload/limits.ts`, kompresor Canvas sisi klien zero-dep, serta pemroses `sharp` sisi server (hapus EXIF/GPS, WebP ≤ 2000px/1600px, `blurDataURL`).
- **Bagian 3 (Tampilan Premium 13A):** Token elevasi & gradien biru-sky, hero 2 kolom + visual CSS/SVG + kartu metrik nyata, layanan Bento Grid dengan sorotan hover rAF, timeline "Cara kerja", bilah CTA mengambang HP pasca-hero, header kaca pasca-scroll + dropdown Layanan, dan OG image merek baru.
- **Bagian 4 (Kartu 4:3, Lightbox & Quick View 13B):** `ProductCard` 4:3 tanpa elemen interaktif bersarang, Lightbox zero-dep dimuat malas (FLIP, zoom, pan, geser, full a11y), dialog `ProductQuickView`, tombol Bagikan & tab detail produk, plus `tests/e2e/lightbox.spec.ts`.
- **Bagian 5 (Dwibahasa Lengkap 13C):** Migration `0038_bilingual_content.sql` (`name_en`, `description_en`), RLS `19_bilingual_content.sql` (5/5 PASS), input EN + "Salin dari ID" di admin, pencarian/tampilan bilingual publik, `LocaleSwitcher` mempertahankan query & hash, dan `tests/e2e/language-audit.spec.ts`.
- **Bagian 6 (WhatsApp Modes):** Migration `0039_whatsapp_mode.sql` (`chooser` | `first` | `round_robin`), `selectWhatsAppContact`, UI mode di `/admin/pengaturan`.
- **Bagian 7 (Gerbang Akhir & Paket Publik):** 8 WebP kurasi (`docs/screenshots/`, ≤ 55 kB), laporan lengkap `docs/REPORT_PHASE_13.md`, dan pembaruan dokumen rilis.

## Verifikasi
- `npm run test`: 31/31 file, **180/180 PASS**
- `npm run lint`, `type-check`, `i18n:check` (648 kunci), `check:admin` (34+52), `check:rpc` (70/70), `check:free-stack`, `scan:secrets`: **PASS**
- `npm run build`: **141/141 SSG (`●`)**, `/admin` tetap `107 kB` (0 B gerak), `/[locale]` `157 kB` (+2 kB)
- `tests/perf/motion-budget.spec.ts` (HP 390×844 CPU 4×): CLS `0.0000`, jank `0–1.5%`, worst `18–97 ms`, long task `83 ms` (**PASS**)
- `tests/e2e/lightbox.spec.ts` (4/4 PASS) & `tests/e2e/language-audit.spec.ts` (3/3 PASS)
- `plpgsql_check`: 78 fungsi, 0 error; Supabase Advisors: 0 ERROR
