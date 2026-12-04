-- =============================================================================
-- Seed 02: Zona Pengantaran Jabodetabek (delivery_zones)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- Cakupan: Jakarta (5 kota), Bogor, Depok, Tangerang, Tangerang Selatan, Bekasi
-- =============================================================================

INSERT INTO public.delivery_zones (
  city, district, province, base_fee, per_km_fee, eta_days_min, eta_days_max, is_active
)
VALUES
  -- Jakarta (5 kota)
  ('Jakarta Pusat', 'Tanah Abang', 'DKI Jakarta', 35000, 3000, 1, 1, true),
  ('Jakarta Pusat', 'Menteng', 'DKI Jakarta', 35000, 3000, 1, 1, true),
  ('Jakarta Selatan', 'Kebayoran Baru', 'DKI Jakarta', 35000, 3000, 1, 1, true),
  ('Jakarta Selatan', 'Setiabudi', 'DKI Jakarta', 35000, 3000, 1, 1, true),
  ('Jakarta Barat', 'Grogol Petamburan', 'DKI Jakarta', 40000, 3000, 1, 1, true),
  ('Jakarta Barat', 'Kebon Jeruk', 'DKI Jakarta', 40000, 3000, 1, 1, true),
  ('Jakarta Timur', 'Pulo Gadung', 'DKI Jakarta', 45000, 3500, 1, 2, true),
  ('Jakarta Timur', 'Cakung', 'DKI Jakarta', 45000, 3500, 1, 2, true),
  ('Jakarta Utara', 'Kelapa Gading', 'DKI Jakarta', 45000, 3500, 1, 2, true),
  ('Jakarta Utara', 'Penjaringan', 'DKI Jakarta', 45000, 3500, 1, 2, true),

  -- Bogor
  ('Kota Bogor', 'Bogor Tengah', 'Jawa Barat', 75000, 4500, 1, 2, true),
  ('Kabupaten Bogor', 'Cibinong', 'Jawa Barat', 75000, 4500, 1, 2, true),

  -- Depok
  ('Kota Depok', 'Beji', 'Jawa Barat', 55000, 4000, 1, 2, true),
  ('Kota Depok', 'Cinere', 'Jawa Barat', 55000, 4000, 1, 2, true),

  -- Tangerang & Tangerang Selatan
  ('Kota Tangerang', 'Tangerang', 'Banten', 55000, 4000, 1, 2, true),
  ('Kota Tangerang', 'Karawaci', 'Banten', 60000, 4000, 1, 2, true),
  ('Kota Tangerang Selatan', 'Serpong', 'Banten', 55000, 4000, 1, 2, true),
  ('Kota Tangerang Selatan', 'Pondok Aren', 'Banten', 50000, 3500, 1, 2, true),

  -- Bekasi
  ('Kota Bekasi', 'Bekasi Selatan', 'Jawa Barat', 55000, 4000, 1, 2, true),
  ('Kabupaten Bekasi', 'Cikarang Barat', 'Jawa Barat', 85000, 5000, 1, 3, true)
ON CONFLICT (city, district) DO NOTHING;
