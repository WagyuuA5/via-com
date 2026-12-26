-- =============================================================================
-- Migration 0012: Delivery Geo Coordinates, Address Pin Validation & Schedule Preference
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Koordinat perkiraan pusat zona pada public.delivery_zones
ALTER TABLE public.delivery_zones
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS display_label text;

COMMENT ON COLUMN public.delivery_zones.latitude IS 'Koordinat lintang perkiraan pusat wilayah/kecamatan untuk penanda peta (bukan batas administratif resmi).';
COMMENT ON COLUMN public.delivery_zones.longitude IS 'Koordinat bujur perkiraan pusat wilayah/kecamatan untuk penanda peta (bukan batas administratif resmi).';
COMMENT ON COLUMN public.delivery_zones.display_label IS 'Label ringkas opsional untuk tampilan peta & pengecek jangkauan.';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'delivery_zones_lat_range_chk') THEN
    ALTER TABLE public.delivery_zones
      ADD CONSTRAINT delivery_zones_lat_range_chk
      CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'delivery_zones_lng_range_chk') THEN
    ALTER TABLE public.delivery_zones
      ADD CONSTRAINT delivery_zones_lng_range_chk
      CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));
  END IF;
END
$$;

-- Isi koordinat perkiraan pusat kecamatan untuk 20 zona Jabodetabek aktif
UPDATE public.delivery_zones SET latitude = -6.1950, longitude = 106.8350 WHERE city = 'Jakarta Pusat' AND district = 'Menteng' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1995, longitude = 106.8130 WHERE city = 'Jakarta Pusat' AND district = 'Tanah Abang' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.2442, longitude = 106.7981 WHERE city = 'Jakarta Selatan' AND district = 'Kebayoran Baru' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.2152, longitude = 106.8295 WHERE city = 'Jakarta Selatan' AND district = 'Setiabudi' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1669, longitude = 106.7897 WHERE city = 'Jakarta Barat' AND district = 'Grogol Petamburan' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1912, longitude = 106.7689 WHERE city = 'Jakarta Barat' AND district = 'Kebon Jeruk' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1856, longitude = 106.9436 WHERE city = 'Jakarta Timur' AND district = 'Cakung' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1919, longitude = 106.8906 WHERE city = 'Jakarta Timur' AND district = 'Pulo Gadung' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1574, longitude = 106.9065 WHERE city = 'Jakarta Utara' AND district = 'Kelapa Gading' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1225, longitude = 106.7850 WHERE city = 'Jakarta Utara' AND district = 'Penjaringan' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.3733, longitude = 106.8159 WHERE city = 'Kota Depok' AND district = 'Beji' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.3358, longitude = 106.7834 WHERE city = 'Kota Depok' AND district = 'Cinere' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.5971, longitude = 106.7996 WHERE city = 'Kota Bogor' AND district = 'Bogor Tengah' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.4816, longitude = 106.8540 WHERE city = 'Kabupaten Bogor' AND district = 'Cibinong' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1783, longitude = 106.6319 WHERE city = 'Kota Tangerang' AND district = 'Tangerang' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.1955, longitude = 106.6126 WHERE city = 'Kota Tangerang' AND district = 'Karawaci' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.3014, longitude = 106.6647 WHERE city = 'Kota Tangerang Selatan' AND district = 'Serpong' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.2665, longitude = 106.7270 WHERE city = 'Kota Tangerang Selatan' AND district = 'Pondok Aren' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.2587, longitude = 106.9822 WHERE city = 'Kota Bekasi' AND district = 'Bekasi Selatan' AND latitude IS NULL;
UPDATE public.delivery_zones SET latitude = -6.2869, longitude = 107.1103 WHERE city = 'Kabupaten Bekasi' AND district = 'Cikarang Barat' AND latitude IS NULL;

-- 2. Validasi koordinat & indikator pin di luar bounding box kasar Jabodetabek pada public.addresses
ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS is_pin_outside_jabodetabek boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.addresses.is_pin_outside_jabodetabek IS 'Bernilai true bila koordinat pin berada di luar bounding box kasar Jabodetabek (-6.9..-5.9, 106.3..107.4). Hanya penanda visual, tidak memengaruhi ongkir.';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_lat_range_chk') THEN
    ALTER TABLE public.addresses
      ADD CONSTRAINT addresses_lat_range_chk
      CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_lng_range_chk') THEN
    ALTER TABLE public.addresses
      ADD CONSTRAINT addresses_lng_range_chk
      CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_lat_lng_pair_chk') THEN
    ALTER TABLE public.addresses
      ADD CONSTRAINT addresses_lat_lng_pair_chk
      CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL));
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.compute_address_pin_outside_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.latitude IS NULL OR NEW.longitude IS NULL THEN
    NEW.is_pin_outside_jabodetabek := false;
  ELSE
    NEW.is_pin_outside_jabodetabek := NOT (
      NEW.latitude >= -6.9 AND NEW.latitude <= -5.9
      AND NEW.longitude >= 106.3 AND NEW.longitude <= 107.4
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.compute_address_pin_outside_flag() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_compute_address_pin_outside_flag') THEN
    CREATE TRIGGER trg_compute_address_pin_outside_flag
      BEFORE INSERT OR UPDATE OF latitude, longitude ON public.addresses
      FOR EACH ROW
      EXECUTE FUNCTION public.compute_address_pin_outside_flag();
  END IF;
END
$$;

-- 3. Kolom preferensi jadwal pengantaran pada public.orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS preferred_delivery_date date,
  ADD COLUMN IF NOT EXISTS preferred_delivery_window text;

COMMENT ON COLUMN public.orders.preferred_delivery_date IS 'Tanggal preferensi pengantaran dari pembeli (menunggu konfirmasi tim pengantaran).';
COMMENT ON COLUMN public.orders.preferred_delivery_window IS 'Rentang waktu preferensi pengantaran: pagi, siang, atau sore.';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_preferred_delivery_window_chk') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_preferred_delivery_window_chk
      CHECK (preferred_delivery_window IS NULL OR preferred_delivery_window IN ('pagi', 'siang', 'sore'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_preferred_delivery_pair_chk') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_preferred_delivery_pair_chk
      CHECK (
        (preferred_delivery_date IS NULL AND preferred_delivery_window IS NULL)
        OR (preferred_delivery_date IS NOT NULL AND preferred_delivery_window IS NOT NULL)
      );
  END IF;
END
$$;

-- 4. RPC set_delivery_preference(p_order_id, p_date, p_window)
CREATE OR REPLACE FUNCTION public.set_delivery_preference(
  p_order_id uuid,
  p_date date,
  p_window text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_eta_min integer := 1;
  v_today date;
  v_min_date date;
  v_max_date date;
  v_city text;
  v_district text;
  v_window_label text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke pesanan ini.' USING ERRCODE = '42501';
  END IF;

  IF v_order.status IN (
    'shipped'::public.order_status,
    'delivered'::public.order_status,
    'cancelled'::public.order_status,
    'refunded'::public.order_status
  ) THEN
    RAISE EXCEPTION 'Preferensi pengantaran tidak dapat diubah untuk pesanan berstatus %.', v_order.status
      USING ERRCODE = 'P0001';
  END IF;

  IF p_window IS NULL OR p_window NOT IN ('pagi', 'siang', 'sore') THEN
    RAISE EXCEPTION 'Slot waktu pengantaran harus salah satu dari: pagi, siang, atau sore.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_date IS NULL THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran wajib diisi.' USING ERRCODE = 'P0001';
  END IF;

  v_city := v_order.address_snapshot ->> 'city';
  v_district := v_order.address_snapshot ->> 'district';

  IF v_city IS NOT NULL AND v_district IS NOT NULL THEN
    SELECT COALESCE(eta_days_min, 1)
    INTO v_eta_min
    FROM public.delivery_zones
    WHERE lower(trim(city)) = lower(trim(v_city))
      AND lower(trim(district)) = lower(trim(v_district))
      AND is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
      v_eta_min := 1;
    END IF;
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_min_date := v_today + v_eta_min;
  v_max_date := v_today + 30;

  IF p_date < v_min_date THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran minimal % (H+% dari hari ini).', v_min_date, v_eta_min
      USING ERRCODE = 'P0001';
  END IF;

  IF p_date > v_max_date THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran maksimal 30 hari ke depan (hingga %).', v_max_date
      USING ERRCODE = 'P0001';
  END IF;

  -- Hari Minggu (DOW = 0) adalah hari libur operasional pengantaran
  IF EXTRACT(DOW FROM p_date) = 0 THEN
    RAISE EXCEPTION 'Pengantaran tidak beroperasi pada hari Minggu. Silakan pilih hari Senin–Sabtu.'
      USING ERRCODE = 'P0001';
  END IF;

  v_window_label := CASE p_window
    WHEN 'pagi' THEN 'Pagi (09.00–12.00 WIB)'
    WHEN 'siang' THEN 'Siang (12.00–15.00 WIB)'
    ELSE 'Sore (15.00–18.00 WIB)'
  END;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);

  UPDATE public.orders
  SET preferred_delivery_date = p_date,
      preferred_delivery_window = p_window
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
  VALUES (
    v_order.id,
    v_order.status,
    v_order.status,
    format('Preferensi pengantaran diperbarui: %s, slot %s (menunggu konfirmasi tim)', to_char(p_date, 'DD Mon YYYY'), v_window_label),
    v_uid
  );

  PERFORM set_config('vcom.order_rpc_bypass', '', true);

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.set_delivery_preference(uuid, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_delivery_preference(uuid, date, text) TO authenticated;
