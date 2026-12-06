# PR Fase 1 — Database, RLS, dan Autentikasi

## Ringkasan
Membangun seluruh skema database inti pada project Supabase baru `v-com-id` (`xxygmrowmxiutzynbojl`), mengaktifkan Row Level Security (RLS) di semua tabel dan storage bucket, serta mengimplementasikan modul Auth (`login`, `register`, `logout`, `lupa-password`, `reset-password`) dan proteksi middleware `/admin` & `/akun`.

## Daftar Perubahan
- 7 migration SQL (`supabase/migrations/0001_profiles.sql` s.d. `0007_rls_policies.sql`) untuk 13 tabel, trigger `handle_new_user`, `prevent_role_escalation` (`SECURITY INVOKER`), `is_admin()`, RPC `check_warranty_by_serial()`, dan 3 storage bucket (`product-images`, `rfq-documents`, `service-photos`).
- Seed awal katalog & zona Jabodetabek (`supabase/seed/`) serta generasi tipe `src/types/database.types.ts`.
- Modul Auth di `src/features/auth/` dan halaman di `src/app/(auth)/`, `src/app/api/auth/callback/route.ts`, `src/app/(user)/akun/page.tsx`.
- Proteksi middleware berbasis `supabase.auth.getUser()` di `src/lib/supabase/middleware.ts`.
- Dokumentasi ERD, policy, dan cara buat admin manual di `docs/DATABASE.md`.

## Cara Uji
1. Uji akses `/admin` dan `/akun` tanpa login → redirect ke `/login?next=...`.
2. Daftar di `/register` → cek `profiles.role = 'user'`, akses `/admin` → diarahkan ke `/`.
3. Verifikasi uji RLS (`anon`, isolasi User A/B, anti-eskalasi role, akses admin) dan Supabase Advisors.
4. `npm run lint`, `npm run type-check`, `npm run build` lulus.
