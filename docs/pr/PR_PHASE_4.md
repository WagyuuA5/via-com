# PR Fase 4 — Alur RFQ Sewa Korporat & Pantau Status di Akun

## Ringkasan
Membangun alur bisnis utama V-com: wizard RFQ 4 langkah mobile-first di `/penawaran` (draf `localStorage` aman, wajib login saat kirim, unggah dokumen privat tervalidasi server), halaman daftar & detail RFQ di `/akun/penawaran`, serta hardening database melalui `0010_rfq_workflow.sql` dan `0010b_rfq_policy_cleanup.sql`.

## Daftar Perubahan
- Migration `0010_rfq_workflow.sql` & `0010b_rfq_policy_cleanup.sql`: tabel `rfq_events` + trigger otomatis, RPC `cancel_rfq()` & `respond_to_quote()`, rate limit 5 RFQ/24 jam, constraint panjang/durasi/qty, dan hardening RLS `rfq`/`rfq_items`.
- Modul `src/features/rfq/` (`types.ts`, `schemas.ts`, `utils.ts`, `queries.ts`, `actions.ts`, wizard 4 langkah, konfirmasi, daftar & detail RFQ, dialog konfirmasi, dan unit test Vitest).
- Halaman `/penawaran`, `/akun/penawaran`, `/akun/penawaran/[id]`, dan tautan **Penawaran Saya** di `/akun`.
- Update `docs/DATABASE.md`, `docs/PRELAUNCH_CHECKLIST.md`, dan `src/types/database.types.ts`.

## Cara Uji
1. Uji wizard 4 langkah di `/penawaran?produk=lenovo-thinkpad-t14-gen-4` tanpa login → login → draf tetap utuh → kirim → cek nomor `RFQ-YYYY-NNNNNN`.
2. Uji `/akun/penawaran` & `/akun/penawaran/[id]`: cek timeline `rfq_events`, signed URL dokumen, dan aksi Terima/Tolak/Batalkan.
3. Jalankan uji RLS/RPC/rate-limit, Supabase Advisors, serta `npm run test`, `npm run lint`, `npm run type-check`, `npm run build`.
