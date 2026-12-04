# Arsitektur V-com.id

## Pendekatan Modular Berbasis Fitur (Feature-Based Modular)

Kode aplikasi dipisahkan dari file konfigurasi melalui direktori `src/`:

- `src/app/(user)/`: Seluruh halaman publik dan user **V-com** (tanpa prefix locale).
- `src/app/(auth)/`: Halaman autentikasi (login, register, lupa password).
- `src/app/(admin)/admin/`: Seluruh halaman **V-com Admin** (Bahasa Indonesia saja, terpisah layout & sidebar).
- `src/app/api/`: Route handler dan webhook.
- `src/features/<nama-fitur>/`: Modul mandiri per domain (`catalog`, `rfq`, `orders`, `delivery`, `service`, `warranty`, `account`, `auth`), masing-masing berisi `components/`, `actions.ts`, `queries.ts`, `schemas.ts`, dan `types.ts`.
- `src/components/`: Komponen bersama (`ui/` untuk shadcn/ui, `user/`, `admin/`, `providers/`).
- `src/lib/`: Utilitas inti (`supabase/`, `i18n/`, `env.ts`, `utils.ts`, `constants.ts`).
- `src/messages/`: File terjemahan `id.json` (default) dan `en.json` (khusus sisi user).
- `src/styles/tokens.css`: Design tokens warna, radius, dan mode gelap.
- `supabase/migrations/`: Semua perubahan database wajib melalui file SQL migration berurutan.
