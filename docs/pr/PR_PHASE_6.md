# PR Fase 6 — Pengantaran Jabodetabek, Peta, Jangkauan & Jadwal

## Ringkasan
Membangun pengalaman pengantaran Jabodetabek menyeluruh di V-com: halaman `/pengantaran` dengan pengecek jangkauan 3 status dan peta Leaflet + OpenStreetMap lazy-loaded, pin lokasi opsional di formulir alamat, serta preferensi tanggal & slot waktu pengantaran pada checkout, halaman pembayaran, dan detail pesanan (tervalidasi penuh di server melalui RPC `set_delivery_preference()`).

## Daftar Perubahan
- Migration `0012_delivery_geo_schedule.sql`:
  - `delivery_zones`: kolom `latitude`, `longitude` (koordinat perkiraan pusat 20 zona Jabodetabek), dan `display_label`.
  - `addresses`: check constraint rentang koordinat & pasangan non-null, serta kolom `is_pin_outside_jabodetabek` otomatis via trigger `trg_compute_address_pin_outside_flag`.
  - `orders`: kolom `preferred_delivery_date`, `preferred_delivery_window` (`pagi` | `siang` | `sore`), dan RPC `set_delivery_preference(p_order_id, p_date, p_window)` (`SECURITY DEFINER`, `SET search_path = ''`, audit ke `orders_events`).
- Modul `src/features/delivery/`:
  - `types.ts`, `schemas.ts`, `utils.ts` (`evaluateCoverage` 3 status memakai `getShippingQuote`), `queries.ts`, `actions.ts`, dan unit test `__tests__/delivery.test.ts`.
  - `coverage-checker.tsx` (cascading Provinsi → Kota → Kecamatan, `aria-live="polite"`).
  - `coverage-map-client.tsx` & `coverage-map-lazy.tsx` (Leaflet `ssr: false` + `IntersectionObserver`, pasif default, custom `L.divIcon`, daftar teks alternatif).
  - `pin-picker-map-client.tsx` & `pin-picker-map-lazy.tsx` (pin draggable opsional + `"Gunakan lokasi saya"` hanya saat klik + peringatan di luar bounding box Jabodetabek).
  - `delivery-preference-form.tsx` (tanggal H+eta s.d. H+30, tolak Minggu, slot Pagi/Siang/Sore, label preferensi).
- Halaman `src/app/(user)/pengantaran/page.tsx`: Hero, CoverageChecker, CoverageMapLazy, Cara Kerja, Syarat Serah Terima & Jam Operasional, 5 FAQ Accordion, CTA WhatsApp, Open Graph, dan JSON-LD `Service` (`areaServed` dari `delivery_zones`).
- Integrasi minimal `src/features/orders/`: pin picker opsional di `AddressForm`, preferensi jadwal opsional di `CheckoutClient` & `PaymentInstructionsView` & `OrderDetailView`, serta tombol `"Buka titik di peta"` di `OrderDetailView`.
- Update `src/lib/site-config.ts`, `src/messages/{id,en}.json`, `src/types/database.types.ts`, `docs/DATABASE.md`, `docs/PRELAUNCH_CHECKLIST.md`, dan `docs/CHANGELOG.md`.

## Cara Uji
1. Buka `/pengantaran`: uji cek jangkauan untuk 3 status (`Tercakup`, `Perlu konfirmasi`, `Di luar area`), pastikan peta Leaflet baru dimuat saat di-scroll dan pasif hingga tombol `"Aktifkan interaksi peta"` diklik.
2. Tambah alamat baru di `/akun/alamat` atau `/checkout` dengan pin lokasi opsional; pastikan ongkir tetap ditentukan oleh kota/kecamatan dan tidak berubah oleh posisi pin.
3. Buat pesanan di `/checkout` dengan atau tanpa preferensi jadwal, lalu ubah preferensi di halaman pembayaran atau `/akun/pesanan/[id]`; verifikasi entri log tercatat di `orders_events` dan hari Minggu ditolak.
4. Jalankan uji DB rollback-safe (E.1–E.5), Supabase Advisors, serta `npm run test`, `npm run lint`, `npm run type-check`, dan `npm run build`.
