# PR Fase 7 — Servis & Garansi

## Ringkasan
Membangun layanan servis laptop/PC dan verifikasi/klaim garansi V-com: halaman publik `/servis` & `/garansi`, wizard 3 langkah `/servis/baru` (mendukung servis reguler, klaim garansi aktif, maupun unit sewa korporat dari RFQ berstatus `accepted`), pelacakan tiket privat di `/akun/servis` & `/akun/servis/[id]`, manajemen & penautan garansi di `/akun/garansi`, serta hardening database dan rate-limiting di `0013_service_warranty_workflow.sql`.

## Daftar Perubahan
- Migration `0013_service_warranty_workflow.sql`:
  - `service_tickets`: `ticket_type`, `warranty_id`, `rfq_id`, `category` (enum `service_issue_category`), `model`, `contact_name`, `contact_phone`, `address_id`, `pickup_method`, `preferred_date`, `photos` (maks 4), `warranty_status_at_submission`, serta constraint panjang & format serial.
  - Hardening RLS (`service_tickets`/`ticket_events` tulis hanya admin) + trigger guard `trg_guard_ticket_mutation` + trigger log otomatis `trg_log_ticket_status_event` + pengetatan bucket `service-photos` (5 MB, JPG/PNG/WEBP).
  - RPC `SECURITY DEFINER` (`SET search_path = ''`): `create_service_ticket()`, `add_ticket_photos()`, `add_ticket_note()`, `cancel_service_ticket()`, `link_warranty_to_account()`, dan `check_warranty_by_serial(p_serial, p_client_hash)` dengan tabel rate-limit `warranty_lookup_attempts` (10/hash/10m, 300/global/10m) & job `pg_cron` `vcom_cleanup_warranty_lookups`.
- Dev seed `supabase/seed/dev/03_warranties_demo.sql` (`DEMO-SN-1001`, `DEMO-SN-1002`, `DEMO-SN-9001`).
- Modul `src/features/warranty/` & `src/features/service/` + unit test Vitest (`warranty.test.ts`, `service.test.ts`).
- Halaman `/servis`, `/garansi`, `/servis/baru`, `/akun/servis`, `/akun/servis/[id]`, `/akun/garansi`, serta tautan **Servis Saya** & **Garansi Saya** di `/akun`.
- Update `src/lib/site-config.ts`, `.env.example`, `src/messages/{id,en}.json`, `src/types/database.types.ts`, `docs/DATABASE.md`, `docs/PRELAUNCH_CHECKLIST.md`, dan `docs/CHANGELOG.md`.

## Cara Uji
1. Buka `/garansi` (tanpa login): uji `DEMO-SN-1001` (aktif), `DEMO-SN-9001` (berakhir), dan serial salah/tidak ada (respons identik tanpa bocor data pelanggan).
2. Login → `/akun/garansi`: tautkan garansi dari pesanan berstatus `delivered`, klik **Ajukan Klaim** → pastikan `/servis/baru` terisi otomatis dengan tipe klaim garansi.
3. Buat tiket servis 3 langkah di `/servis/baru`, unggah foto kondisi, cek `/akun/servis` & `/akun/servis/[id]` (timeline `ticket_events`, foto signed URL, tambah catatan, batalkan tiket `open`).
4. Jalankan uji DB rollback-safe (E.1–E.7), Supabase Advisors, serta `npm run test`, `npm run lint`, `npm run type-check`, dan `npm run build`.
