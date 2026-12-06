# PR Fase 0 — Fondasi Proyek V-com.id

## Ringkasan
Menyiapkan fondasi Next.js (App Router + TypeScript strict), Tailwind CSS v4, konfigurasi `shadcn/ui`, `next-intl` (ID default tanpa prefix URL, EN siap pakai untuk user, admin tetap ID), helper Supabase client/server/middleware, design tokens V-com, dan struktur modular berbasis fitur di bawah `src/`.

## Daftar Perubahan
- Konfigurasi proyek: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `components.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`.
- Internasionalisasi: `src/lib/i18n/request.ts`, `src/messages/id.json`, `src/messages/en.json`.
- Helper Supabase & env: `src/lib/env.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/middleware.ts`.
- Design tokens & layout dasar kosong: `src/styles/tokens.css`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(user)/layout.tsx`, `src/app/(admin)/admin/layout.tsx`.
- Dokumentasi awal: `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/CHANGELOG.md`.

## Cara Uji
1. Jalankan `npm run lint`, `npm run type-check`, dan `npm run build` — semua lulus.
2. Jalankan `npm run dev`, buka `/` (**V-com**) dan `/admin` (**V-com Admin**).
