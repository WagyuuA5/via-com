# PR Fase 3 — Katalog & Detail Produk (Sewa dan Jual)

## Ringkasan
Mengimplementasikan katalog sewa (`/sewa`) dan jual (`/beli`) berbasis URL `searchParams` dengan filter, pencarian, pengurutan, dan paginasi, serta halaman detail produk (`/sewa/[slug]`, `/beli/[slug]`) dengan ISR, galeri gambar, spesifikasi teknis, dan produk serupa.

## Daftar Perubahan
- Migration `supabase/migrations/0009_catalog_indexes.sql`, perluasan seed dev 24 produk di `supabase/seed/dev/01_catalog.sql`, `remotePatterns` di `next.config.ts`, dan `src/lib/supabase/public.ts` (anon stateless).
- Modul `src/features/catalog/` (`types.ts`, `schemas.ts`, `utils.ts`, `queries.ts`, komponen UI, dan unit test Vitest).
- Halaman `/sewa`, `/beli`, `/sewa/[slug]`, `/beli/[slug]` (+ `not-found.tsx`), dan tautan produk unggulan Homepage.

## Cara Uji
1. Uji filter kategori/brand/harga/stok, pencarian, sortir, paginasi, dan parameter URL ngawur (`/sewa?halaman=-5&urut=acak`).
2. Uji produk khusus jual di `/sewa/[slug]` → 404 rapi.
3. Jalankan `npm run test`, `npm run lint`, `npm run type-check`, `npm run build` — semua lulus.
