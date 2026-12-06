# PR Fase 5 — Keranjang, Checkout B2C, Instruksi Transfer & Riwayat Pesanan

## Ringkasan
Membangun alur pembelian laptop/PC B2C end-to-end di V-com: keranjang belanja lintas perangkat (`localStorage` + validasi harga/stok server), formulir alamat Jabodetabek, checkout terproteksi melalui RPC atomik `create_order()`, instruksi transfer bank dengan kode unik anti-bentrok, unggah bukti transfer ke bucket privat `payment-proofs`, riwayat/detail pesanan dengan timeline `orders_events`, serta dokumen cetak **Invoice / Bukti Pesanan**.

## Daftar Perubahan
- Migration `0011_orders_workflow.sql`: kolom `stock_sale` pada `products`, kolom pembayaran & `address_snapshot` pada `orders`, tabel `orders_events` + trigger otomatis, trigger guard `guard_order_mutation()`, RPC `create_order()`, `cancel_order()`, `submit_payment_proof()`, `expire_stale_orders()`, `expire_own_stale_orders()`, dan bucket privat `payment-proofs`.
- Migration `0011b_orders_hardening.sql`: pembersihan kedaluwarsa global sebelum cek stok di `create_order()`, penjadwalan `pg_cron` `vcom_expire_stale_orders` tiap 15 menit, batas penimbunan maksimal 20 total unit pending per pengguna, dan pengacakan `payment_code` anti-bentrok dengan `pg_advisory_xact_lock`.
- Modul `src/features/cart/` (store, context, tombol header badge, halaman `/keranjang`, unit test Vitest).
- Modul `src/features/orders/` (`shipping.ts` single source of truth ongkir Jabodetabek, `schemas.ts`, `queries.ts`, `actions.ts`, `address-form.tsx`, `checkout-client.tsx`, `payment-instructions-view.tsx`, `order-detail-view.tsx`, `invoice-view.tsx` berjudul `Invoice / Bukti Pesanan`, unit test Vitest).
- Halaman `/keranjang`, `/checkout`, `/checkout/[orderId]/pembayaran`, `/akun/pesanan`, `/akun/pesanan/[id]`, dan `/akun/pesanan/[id]/invoice`.
- Update `docs/DATABASE.md`, `docs/PRELAUNCH_CHECKLIST.md`, dan `src/types/database.types.ts`.

## Cara Uji
1. Tambah produk jual ke keranjang dari `/beli` atau `/produk/[slug]`, ubah jumlah di `/keranjang`, lanjut ke `/checkout`.
2. Tambah alamat Jabodetabek, buat pesanan → pastikan dialihkan ke `/checkout/[orderId]/pembayaran`, kode unik tampil, stok berkurang atomik, dan bukti transfer dapat diunggah ke bucket privat `payment-proofs`.
3. Periksa `/akun/pesanan`, `/akun/pesanan/[id]` (timeline `orders_events` + tombol batalkan), dan `/akun/pesanan/[id]/invoice` (judul **Invoice / Bukti Pesanan**).
4. Jalankan uji DB rollback-safe (pelepasan stok kedaluwarsa global, batas 20 unit pending, anti-bentrok `payment_code`, RLS/RPC), Supabase Advisors, serta `npm run test`, `npm run lint`, `npm run type-check`, `npm run build`.
