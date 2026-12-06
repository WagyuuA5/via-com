# PR Fase 2 — Design System, Layout User, dan Homepage

## Ringkasan
Membangun Design System V-com berbasis `shadcn/ui`, layout user responsif (sticky header, mobile Sheet, bottom navigation 5 item, footer accordion mobile, tombol WhatsApp mengambang, switcher ID/EN), dan Homepage 9 section yang kredibel untuk segmen B2B korporat dan B2C.

## Daftar Perubahan
- Token warna & tipografi `Plus Jakarta Sans` (`src/styles/tokens.css`, `src/app/globals.css`), 11 komponen UI di `src/components/ui/`, dan showcase dev-only `/dev/ui` (404 di produksi).
- Komponen layout user di `src/components/user/` + route placeholder valid agar tidak ada 404.
- Homepage modular di `src/features/home/` (Hero, Angka Kepercayaan, Layanan, Produk Unggulan dari Supabase, Cara Kerja, Area Jabodetabek, Slot Mitra, FAQ, CTA) + metadata Open Graph & JSON-LD `Organization`.
- Konfigurasi placeholder di `src/lib/site-config.ts` dan `docs/PRELAUNCH_CHECKLIST.md`.

## Cara Uji
1. Buka `/` pada viewport 360px, 390px, 768px, 1024px, dan 1440px — pastikan tanpa scroll horizontal.
2. Uji switcher bahasa ID/EN, Sheet mobile, bottom nav, dan tombol WhatsApp.
3. Pada `npm run build; next start`, pastikan `/dev/ui` mengembalikan HTTP 404.
4. `npm run lint`, `npm run type-check`, `npm run build` lulus.
