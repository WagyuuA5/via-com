-- =============================================================================
-- Migration 0021: Fase 9B Core — Internal Notes, Kolom Transaksi, Settings 9B,
--                 Delivery Zones RPCs, & Dynamic Delivery Schedule
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tabel internal_notes (append-only, khusus admin; dipakai ulang di 9B & 9C)
CREATE TABLE IF NOT EXISTS public.internal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('rfq', 'order', 'service_ticket', 'warranty', 'contact_message', 'privacy_request')),
  entity_id uuid NOT NULL,
  note text NOT NULL CHECK (char_length(trim(note)) BETWEEN 2 AND 2000),
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_internal_notes_entity_created
  ON public.internal_notes (entity_type, entity_id, created_at DESC);

ALTER TABLE public.internal_notes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'internal_notes' AND policyname = 'internal_notes_select_admin_only') THEN
    CREATE POLICY internal_notes_select_admin_only ON public.internal_notes
      FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.prevent_internal_note_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Forbidden: internal_notes bersifat append-only' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_internal_note_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_internal_note_mutation') THEN
    CREATE TRIGGER trg_prevent_internal_note_mutation
      BEFORE UPDATE OR DELETE ON public.internal_notes
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_internal_note_mutation();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.admin_add_internal_note(
  p_entity_type text,
  p_entity_id uuid,
  p_note text
)
RETURNS public.internal_notes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_clean text;
  v_row public.internal_notes;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());
  v_clean := trim(COALESCE(p_note, ''));

  IF p_entity_type NOT IN ('rfq', 'order', 'service_ticket', 'warranty', 'contact_message', 'privacy_request') THEN
    RAISE EXCEPTION 'Tipe entitas catatan internal tidak valid.' USING ERRCODE = 'P0001';
  END IF;
  IF p_entity_id IS NULL THEN
    RAISE EXCEPTION 'ID entitas wajib diisi.' USING ERRCODE = 'P0001';
  END IF;
  IF char_length(v_clean) < 2 OR char_length(v_clean) > 2000 THEN
    RAISE EXCEPTION 'Catatan internal harus antara 2 hingga 2000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.internal_notes (entity_type, entity_id, note, created_by)
  VALUES (p_entity_type, p_entity_id, v_clean, v_uid)
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'internal_note_added',
    p_entity_type,
    p_entity_id::text,
    format('Menambahkan catatan internal pada %s', p_entity_type),
    NULL,
    jsonb_build_object('note_id', v_row.id)
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_add_internal_note(text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_internal_note(text, uuid, text) TO authenticated;

-- 2. Kolom baru pada rfq, rfq_events, dan orders
ALTER TABLE public.rfq
  ADD COLUMN IF NOT EXISTS quote_version integer NOT NULL DEFAULT 0;

ALTER TABLE public.rfq_events
  ADD COLUMN IF NOT EXISTS metadata jsonb;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_amount numeric(14, 2),
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS shipped_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_delivery_date date,
  ADD COLUMN IF NOT EXISTS confirmed_delivery_window text,
  ADD COLUMN IF NOT EXISTS delivery_confirmed_at timestamptz;

ALTER TABLE public.orders_events
  ADD COLUMN IF NOT EXISTS metadata jsonb;

-- 3. Perluasan whitelist app_settings & seed default 9B
DO $$
BEGIN
  EXECUTE 'ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS app_settings_allowed_keys_chk';
END
$$;

ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_allowed_keys_chk
  CHECK (key IN (
    'admin_mfa_required',
    'low_stock_threshold',
    'company_profile',
    'trust_metrics',
    'delivery_schedule',
    'rfq_quote_validity_days',
    'commerce_settings'
  ));

INSERT INTO public.app_settings (key, value, is_public, description)
VALUES
  (
    'delivery_schedule',
    '{
      "service_days": [1, 2, 3, 4, 5, 6],
      "windows": [
        {"key": "pagi", "label": "Pagi (09.00–12.00 WIB)", "start": "09:00", "end": "12:00"},
        {"key": "siang", "label": "Siang (12.00–15.00 WIB)", "start": "12:00", "end": "15:00"},
        {"key": "sore", "label": "Sore (15.00–18.00 WIB)", "start": "15:00", "end": "18:00"}
      ],
      "max_advance_days": 30,
      "holidays": []
    }'::jsonb,
    false,
    'Jadwal layanan pengantaran (hari layanan ISO 1..7, jendela waktu, batas hari ke depan, daftar tanggal libur YYYY-MM-DD).'
  ),
  (
    'rfq_quote_validity_days',
    '14'::jsonb,
    false,
    'Masa berlaku bawaan penawaran RFQ (dalam hari, 1..90).'
  ),
  (
    'commerce_settings',
    '{"bank_accounts": [], "invoice_seller": {}, "prices_include_tax": null, "return_policy_summary": ""}'::jsonb,
    false,
    'Pengaturan rekening bank transfer, penjual pada invoice, status PPN, dan ringkasan kebijakan retur.'
  )
ON CONFLICT (key) DO NOTHING;

-- Perbarui admin_set_setting (SIGNATURE SAMA) dengan validasi kunci 9B
CREATE OR REPLACE FUNCTION public.admin_set_setting(
  p_key text,
  p_value jsonb
)
RETURNS public.app_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_is_public boolean;
  v_before jsonb := NULL;
  v_row public.app_settings;
  v_days integer;
  v_adv integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());

  IF p_key NOT IN (
    'admin_mfa_required', 'low_stock_threshold', 'company_profile',
    'trust_metrics', 'delivery_schedule', 'rfq_quote_validity_days', 'commerce_settings'
  ) THEN
    RAISE EXCEPTION 'Kunci pengaturan "%" tidak dikenali atau tidak diizinkan.', COALESCE(p_key, '') USING ERRCODE = 'P0001';
  END IF;

  IF p_value IS NULL THEN
    RAISE EXCEPTION 'Nilai pengaturan tidak boleh null.' USING ERRCODE = 'P0001';
  END IF;

  IF p_key = 'admin_mfa_required' THEN
    IF jsonb_typeof(p_value) <> 'boolean' THEN
      RAISE EXCEPTION 'admin_mfa_required harus bernilai boolean (true/false).' USING ERRCODE = 'P0001';
    END IF;
    IF (p_value #>> '{}')::boolean = true
       AND COALESCE((SELECT auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' THEN
      RAISE EXCEPTION 'Aktifkan dan verifikasi MFA TOTP (AAL2) pada sesi Anda terlebih dahulu sebelum mewajibkan admin_mfa_required.'
        USING ERRCODE = '42501';
    END IF;
    v_is_public := false;
  ELSIF p_key = 'low_stock_threshold' THEN
    IF jsonb_typeof(p_value) <> 'number' OR (p_value #>> '{}')::integer < 0 OR (p_value #>> '{}')::integer > 1000 THEN
      RAISE EXCEPTION 'low_stock_threshold harus bilangan bulat antara 0 hingga 1000.' USING ERRCODE = 'P0001';
    END IF;
    v_is_public := false;
  ELSIF p_key = 'rfq_quote_validity_days' THEN
    IF jsonb_typeof(p_value) <> 'number' THEN
      RAISE EXCEPTION 'rfq_quote_validity_days harus berupa angka.' USING ERRCODE = 'P0001';
    END IF;
    v_days := (p_value #>> '{}')::integer;
    IF v_days < 1 OR v_days > 90 THEN
      RAISE EXCEPTION 'rfq_quote_validity_days harus antara 1 hingga 90 hari.' USING ERRCODE = 'P0001';
    END IF;
    v_is_public := false;
  ELSIF p_key = 'delivery_schedule' THEN
    IF jsonb_typeof(p_value) <> 'object'
       OR jsonb_typeof(p_value -> 'service_days') <> 'array'
       OR jsonb_array_length(p_value -> 'service_days') = 0
       OR jsonb_typeof(p_value -> 'windows') <> 'array'
       OR jsonb_array_length(p_value -> 'windows') = 0 THEN
      RAISE EXCEPTION 'delivery_schedule harus memiliki service_days dan windows yang tidak kosong.' USING ERRCODE = 'P0001';
    END IF;
    v_adv := COALESCE((p_value ->> 'max_advance_days')::integer, 30);
    IF v_adv < 1 OR v_adv > 90 THEN
      RAISE EXCEPTION 'max_advance_days harus antara 1 hingga 90 hari.' USING ERRCODE = 'P0001';
    END IF;
    v_is_public := false;
  ELSIF p_key = 'commerce_settings' THEN
    IF jsonb_typeof(p_value) <> 'object' THEN
      RAISE EXCEPTION 'commerce_settings harus berupa objek JSON.' USING ERRCODE = 'P0001';
    END IF;
    v_is_public := false;
  ELSE
    IF jsonb_typeof(p_value) <> 'object' THEN
      RAISE EXCEPTION 'Pengaturan % harus berupa objek JSON.', p_key USING ERRCODE = 'P0001';
    END IF;
    v_is_public := true;
  END IF;

  SELECT value INTO v_before FROM public.app_settings WHERE key = p_key;

  INSERT INTO public.app_settings (key, value, is_public, updated_by, updated_at)
  VALUES (p_key, p_value, v_is_public, v_uid, now())
  ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    is_public = EXCLUDED.is_public,
    updated_by = v_uid,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'setting_updated',
    'app_settings',
    p_key,
    format('Memperbarui pengaturan %s', p_key),
    v_before,
    p_value
  );

  RETURN v_row;
END;
$$;

-- 4. RPC get_payment_instructions(p_order_id) & get_commerce_public()
CREATE OR REPLACE FUNCTION public.get_payment_instructions(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_commerce jsonb;
  v_accounts jsonb;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.user_id <> v_uid AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke pesanan ini.' USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending'::public.order_status THEN
    RAISE EXCEPTION 'Instruksi pembayaran hanya tersedia untuk pesanan berstatus pending.' USING ERRCODE = 'P0001';
  END IF;

  SELECT value INTO v_commerce FROM public.app_settings WHERE key = 'commerce_settings';
  SELECT COALESCE(jsonb_agg(acc), '[]'::jsonb)
  INTO v_accounts
  FROM jsonb_array_elements(COALESCE(v_commerce -> 'bank_accounts', '[]'::jsonb)) AS acc
  WHERE COALESCE((acc ->> 'is_active')::boolean, true) = true;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'total', v_order.total,
    'payment_code', v_order.payment_code,
    'expires_at', v_order.expires_at,
    'bank_accounts', v_accounts
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_payment_instructions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payment_instructions(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_commerce_public()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_commerce jsonb;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT value INTO v_commerce FROM public.app_settings WHERE key = 'commerce_settings';

  RETURN jsonb_build_object(
    'invoice_seller', COALESCE(v_commerce -> 'invoice_seller', '{}'::jsonb),
    'prices_include_tax', COALESCE(v_commerce -> 'prices_include_tax', 'null'::jsonb),
    'return_policy_summary', COALESCE(v_commerce ->> 'return_policy_summary', '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_commerce_public() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_commerce_public() TO authenticated;

-- 5. Satukan set_delivery_preference (SIGNATURE SAMA) membaca delivery_schedule dari app_settings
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
  v_sched jsonb;
  v_max_advance integer := 30;
  v_isodow integer;
  v_window_label text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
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

  IF p_date IS NULL THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran wajib diisi.' USING ERRCODE = 'P0001';
  END IF;

  SELECT value INTO v_sched FROM public.app_settings WHERE key = 'delivery_schedule';
  v_max_advance := COALESCE((v_sched ->> 'max_advance_days')::integer, 30);

  -- Validasi jendela waktu terhadap delivery_schedule (fallback pagi/siang/sore)
  SELECT w ->> 'label'
  INTO v_window_label
  FROM jsonb_array_elements(COALESCE(v_sched -> 'windows', '[]'::jsonb)) AS w
  WHERE w ->> 'key' = p_window
  LIMIT 1;

  IF v_window_label IS NULL THEN
    IF p_window IN ('pagi', 'siang', 'sore') AND (v_sched IS NULL OR jsonb_array_length(COALESCE(v_sched -> 'windows', '[]'::jsonb)) = 0) THEN
      v_window_label := CASE p_window
        WHEN 'pagi' THEN 'Pagi (09.00–12.00 WIB)'
        WHEN 'siang' THEN 'Siang (12.00–15.00 WIB)'
        ELSE 'Sore (15.00–18.00 WIB)'
      END;
    ELSE
      RAISE EXCEPTION 'Slot waktu pengantaran "%" tidak tersedia dalam jadwal layanan.', COALESCE(p_window, '')
        USING ERRCODE = 'P0001';
    END IF;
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
  v_max_date := v_today + v_max_advance;

  IF p_date < v_min_date THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran minimal % (H+% dari hari ini).', v_min_date, v_eta_min
      USING ERRCODE = 'P0001';
  END IF;
  IF p_date > v_max_date THEN
    RAISE EXCEPTION 'Tanggal preferensi pengantaran maksimal % hari ke depan (hingga %).', v_max_advance, v_max_date
      USING ERRCODE = 'P0001';
  END IF;

  v_isodow := EXTRACT(ISODOW FROM p_date)::integer;
  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(COALESCE(v_sched -> 'service_days', '[1,2,3,4,5,6]'::jsonb)) AS d
    WHERE d::integer = v_isodow
  ) THEN
    RAISE EXCEPTION 'Pengantaran tidak beroperasi pada hari tersebut sesuai jadwal layanan.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(COALESCE(v_sched -> 'holidays', '[]'::jsonb)) AS h
    WHERE h = to_char(p_date, 'YYYY-MM-DD')
  ) THEN
    RAISE EXCEPTION 'Tanggal % adalah hari libur layanan pengantaran.', p_date USING ERRCODE = 'P0001';
  END IF;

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
    format('Preferensi pengantaran ditetapkan: %s, %s', to_char(p_date, 'DD Mon YYYY'), v_window_label),
    v_uid
  );

  PERFORM set_config('vcom.order_rpc_bypass', '', true);

  RETURN v_order;
END;
$$;

-- 6. RPC Zona Pengantaran: admin_upsert_delivery_zone & admin_set_zone_active
CREATE OR REPLACE FUNCTION public.admin_upsert_delivery_zone(p jsonb)
RETURNS public.delivery_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_city text;
  v_district text;
  v_province text;
  v_display_label text;
  v_base_fee numeric(14, 2);
  v_per_km_fee numeric(14, 2);
  v_eta_min integer;
  v_eta_max integer;
  v_lat double precision;
  v_lng double precision;
  v_is_active boolean;
  v_before jsonb := NULL;
  v_row public.delivery_zones;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_id := NULLIF(trim(COALESCE(p ->> 'id', '')), '')::uuid;
  v_city := trim(COALESCE(p ->> 'city', ''));
  v_district := trim(COALESCE(p ->> 'district', ''));
  v_province := trim(COALESCE(p ->> 'province', ''));
  v_display_label := NULLIF(trim(COALESCE(p ->> 'display_label', '')), '');
  v_base_fee := COALESCE((p ->> 'base_fee')::numeric(14, 2), -1);
  v_per_km_fee := COALESCE((p ->> 'per_km_fee')::numeric(14, 2), 0);
  v_eta_min := COALESCE((p ->> 'eta_days_min')::integer, 0);
  v_eta_max := COALESCE((p ->> 'eta_days_max')::integer, 0);
  v_lat := NULLIF(trim(COALESCE(p ->> 'latitude', '')), '')::double precision;
  v_lng := NULLIF(trim(COALESCE(p ->> 'longitude', '')), '')::double precision;
  v_is_active := COALESCE((p ->> 'is_active')::boolean, true);

  IF char_length(v_city) < 2 OR char_length(v_district) < 2 OR char_length(v_province) < 2 THEN
    RAISE EXCEPTION 'Kota, kecamatan, dan provinsi wajib diisi.' USING ERRCODE = 'P0001';
  END IF;
  IF v_base_fee < 0 OR v_per_km_fee < 0 THEN
    RAISE EXCEPTION 'Ongkos kirim tidak boleh negatif.' USING ERRCODE = 'P0001';
  END IF;
  IF v_eta_min < 1 OR v_eta_max < v_eta_min OR v_eta_max > 30 THEN
    RAISE EXCEPTION 'Estimasi hari (eta_days_min..eta_days_max) tidak valid.' USING ERRCODE = 'P0001';
  END IF;
  IF (v_lat IS NULL) <> (v_lng IS NULL) THEN
    RAISE EXCEPTION 'Koordinat latitude dan longitude harus diisi berpasangan.' USING ERRCODE = 'P0001';
  END IF;
  IF v_lat IS NOT NULL AND (v_lat < -90 OR v_lat > 90 OR v_lng < -180 OR v_lng > 180) THEN
    RAISE EXCEPTION 'Koordinat latitude (-90..90) atau longitude (-180..180) di luar rentang.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.delivery_zones z
    WHERE lower(trim(z.city)) = lower(v_city)
      AND lower(trim(z.district)) = lower(v_district)
      AND (v_id IS NULL OR z.id <> v_id)
  ) THEN
    RAISE EXCEPTION 'Zona untuk %, % sudah terdaftar.', v_district, v_city USING ERRCODE = '23505';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.delivery_zones (
      city, district, province, display_label, base_fee, per_km_fee,
      eta_days_min, eta_days_max, latitude, longitude, is_active
    )
    VALUES (
      v_city, v_district, v_province, COALESCE(v_display_label, v_district || ', ' || v_city),
      v_base_fee, v_per_km_fee, v_eta_min, v_eta_max, v_lat, v_lng, v_is_active
    )
    RETURNING * INTO v_row;
  ELSE
    SELECT jsonb_build_object('base_fee', base_fee, 'eta_days_min', eta_days_min, 'eta_days_max', eta_days_max, 'is_active', is_active)
    INTO v_before
    FROM public.delivery_zones WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Zona pengantaran tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.delivery_zones
    SET city = v_city,
        district = v_district,
        province = v_province,
        display_label = COALESCE(v_display_label, v_district || ', ' || v_city),
        base_fee = v_base_fee,
        per_km_fee = v_per_km_fee,
        eta_days_min = v_eta_min,
        eta_days_max = v_eta_max,
        latitude = v_lat,
        longitude = v_lng,
        is_active = v_is_active,
        updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  PERFORM public.log_admin_action(
    CASE WHEN v_id IS NULL THEN 'delivery_zone_created' ELSE 'delivery_zone_updated' END,
    'delivery_zone',
    v_row.id::text,
    format('%s zona %s, %s', CASE WHEN v_id IS NULL THEN 'Menambah' ELSE 'Memperbarui' END, v_row.district, v_row.city),
    v_before,
    jsonb_build_object('base_fee', v_row.base_fee, 'eta_days_min', v_row.eta_days_min, 'eta_days_max', v_row.eta_days_max, 'is_active', v_row.is_active)
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_delivery_zone(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_delivery_zone(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_zone_active(
  p_id uuid,
  p_active boolean
)
RETURNS public.delivery_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prev boolean;
  v_row public.delivery_zones;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT is_active INTO v_prev FROM public.delivery_zones WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Zona pengantaran tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.delivery_zones
  SET is_active = COALESCE(p_active, false),
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'delivery_zone_toggled',
    'delivery_zone',
    v_row.id::text,
    format('Mengubah status zona %s, %s menjadi %s', v_row.district, v_row.city, CASE WHEN v_row.is_active THEN 'aktif' ELSE 'nonaktif' END),
    jsonb_build_object('is_active', v_prev),
    jsonb_build_object('is_active', v_row.is_active)
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_zone_active(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_zone_active(uuid, boolean) TO authenticated;
