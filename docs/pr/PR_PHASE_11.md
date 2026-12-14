# PR: Phase 11 — Dev Speed, Customer Motion, Unified WhatsApp & Site Content CMS

- **Source branch:** `feat/phase-11-motion-whatsapp-content`
- **Base branch:** `feat/phase-10d-admin-host` (integrasi akhir ke `develop` mengikuti `docs/MERGE_PLAN.md`)
- **Laporan lengkap:** [docs/REPORT_PHASE_10D_11.md](../REPORT_PHASE_10D_11.md)

## Ringkasan Perubahan

1. **Bagian 0 — Kecepatan Dev & Efisiensi Payload**
   - Pemecahan `src/messages/{id,en}.json` menjadi 15 berkas per namespace + `ClientMessagesProvider` per rute (`/` pesan klien -95%, `/admin` -98%).
   - Muat malas `CartMiniSheet`, `UserMobileMenu`, `LocaleSwitcher`, `WhatsAppContactPicker`, dan `AnnouncementBar`; pencabutan impor `zod` dari `src/features/rfq/utils.ts` (`/penawaran` turun ke **135 kB**).
   - Promosi Turbopack sebagai default `npm run dev` (Ready 2,9s vs 10,9s; `/` dingin 8,2s vs 30,9s), penambahan `dev:timing`, `dev:prewarm`, dan perluasan `npm run doctor`.
2. **Bagian 1 (11A) — Sistem Animasi Sisi Pelanggan & Skeleton**
   - `src/styles/motion.css` (hanya di layout pelanggan, **0 B** di `/admin`), komponen ringan `src/components/motion/*` dengan dukungan `prefers-reduced-motion` dan `data-motion="lite"`, `loading.tsx` skeleton, serta `tests/perf/motion-budget.spec.ts` (mobile 390×844 CPU 4×: CLS 0,0035, jank 0–0,3%, worst frame 7–48 ms, 0 long task interaksi).
3. **Bagian 2 (11B) — Kontak WhatsApp Click-to-Chat Terpadu**
   - `src/lib/whatsapp.ts` + `src/lib/whatsapp-schema.ts`, `WhatsAppContactButton` + `WhatsAppContactPicker` dengan cadangan Admin 1 (`+62 856-9454-0860`) & Admin 2 (`+62 857-1111-7108`), fallback no-JS ke `/kontak`, JSON-LD `contactPoint`, migration `0032_whatsapp_setting.sql`, dan UI `/admin/pengaturan`.
4. **Bagian 3 (11C) — Kendali Konten Situs (`/admin/konten`)**
   - Migrations `0033`–`0034d` (`site_content_blocks`, `faqs`, `client_logos`, `testimonials` dengan constraint `consent_confirmed`, `products.is_featured`/`featured_order`, bucket `site-assets`, 8 RPC `SECURITY DEFINER`, policy `TO anon` terpisah), RLS `16_site_content.sql` (16/16 PASS), cache bertag `revalidateTag("site-content")`, dan UI `/admin/konten` tanpa animasi.

## Bukti Gerbang

- `npm run scan:secrets`: PASS (592 berkas, 0 temuan)
- `npm run i18n:check`: PASS (14 namespace, 630 kunci cocok)
- `npm run check:admin`: PASS (34 rute + 51 Server Action)
- `npm run check:rpc`: PASS (68/68 client-callable tertutup)
- `npm run check:env-names` & `npm run check:routes`: PASS (78 rute)
- `npm run lint` & `npm run type-check`: PASS (0 error, 0 warning)
- `npm run test`: PASS (24/24 berkas, 153/153 tes)
- `npm run build`: PASS (141/141 halaman SSG, `/penawaran` 135 kB, `/admin` 107 kB)
- Playwright E2E publik + axe + WhatsApp + perf: PASS (22/22)
- Playwright E2E dua host: PASS (3/3)
- `npm run dev:smoke` & `npm run dev:smoke:fast`: PASS (15/15 & 15/15)
- Supabase `xxygmrowmxiutzynbojl`: `16_site_content.sql` 16/16 PASS, `plpgsql_check` 0 error, Advisors 0 ERROR.
