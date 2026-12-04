# Changelog V-com.id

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
