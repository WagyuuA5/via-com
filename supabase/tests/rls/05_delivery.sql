-- =============================================================================
-- RLS Test 05: Delivery Zones, Coordinates & Dynamic Schedule — Deep Regression
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111105';
  v_ub uuid := '22222222-2222-4222-8222-222222222205';
  v_addr_pin1 uuid;
  v_addr_pin2 uuid;
  v_prod uuid;
  v_ord1 public.orders;
  v_ord2 public.orders;
  v_sunday date;
  v_monday date;
  v_anon_zones int;
  v_anon_addr int;
  v_bad_lat_blocked boolean := false;
  v_bad_lng_blocked boolean := false;
  v_sunday_blocked_default boolean := false;
  v_sunday_allowed_when_enabled boolean := false;
  v_past_date_blocked boolean := false;
  v_cross_pref_blocked boolean := false;
  v_fee_independent_of_pin boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls05_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls05_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
  VALUES (v_ua, 'Pin 1', 'User A', '081200000051', 'Jl. Sudirman 50', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', -6.2442, 106.7981)
  RETURNING id INTO v_addr_pin1;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
  VALUES (v_ua, 'Pin 2', 'User A', '081200000051', 'Jl. Sudirman 52', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', -6.5000, 107.1000)
  RETURNING id INTO v_addr_pin2;

  BEGIN
    INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
    VALUES (v_ua, 'BadLat', 'User A', '081200000051', 'Jl. X', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', 99.9, 106.8);
  EXCEPTION WHEN OTHERS THEN
    v_bad_lat_blocked := true;
  END;

  BEGIN
    INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
    VALUES (v_ua, 'BadLng', 'User A', '081200000051', 'Jl. X', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', -6.2, 200.5);
  EXCEPTION WHEN OTHERS THEN
    v_bad_lng_blocked := true;
  END;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_zones FROM public.delivery_zones WHERE is_active = true;
  SELECT count(*) INTO v_anon_addr FROM public.addresses;
  RESET ROLE;

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod, 'sale', 10, 'test-05', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 10 WHERE id = v_prod;
  UPDATE public.delivery_zones SET fee_confirmed = true WHERE lower(city) = 'jakarta selatan' AND lower(district) = 'kebayoran baru';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord1 := public.create_order(v_addr_pin1, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls05-1');
  v_ord2 := public.create_order(v_addr_pin2, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls05-2');
  v_fee_independent_of_pin := (v_ord1.shipping_fee = v_ord2.shipping_fee);

  v_sunday := ((now() AT TIME ZONE 'Asia/Jakarta')::date + 1);
  WHILE EXTRACT(ISODOW FROM v_sunday) <> 7 LOOP
    v_sunday := v_sunday + 1;
  END LOOP;
  v_monday := v_sunday + 1;

  -- Minggu ditolak saat default service_days [1..6]
  BEGIN
    PERFORM public.set_delivery_preference(v_ord1.id, v_sunday, 'pagi');
  EXCEPTION WHEN OTHERS THEN
    v_sunday_blocked_default := true;
  END;

  -- Tanggal lampau ditolak
  BEGIN
    PERFORM public.set_delivery_preference(v_ord1.id, ((now() AT TIME ZONE 'Asia/Jakarta')::date - 1), 'pagi');
  EXCEPTION WHEN OTHERS THEN
    v_past_date_blocked := true;
  END;

  -- Aktifkan Minggu (7) di app_settings.delivery_schedule -> Minggu DITERIMA
  UPDATE public.app_settings
  SET value = jsonb_set(value, '{service_days}', '[1,2,3,4,5,6,7]'::jsonb)
  WHERE key = 'delivery_schedule';
  v_ord1 := public.set_delivery_preference(v_ord1.id, v_sunday, 'pagi');
  v_sunday_allowed_when_enabled := (v_ord1.preferred_delivery_date = v_sunday);

  -- User B tidak bisa mengubah preferensi pesanan User A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.set_delivery_preference(v_ord1.id, v_monday, 'siang');
  EXCEPTION WHEN OTHERS THEN
    v_cross_pref_blocked := true;
  END;

  v_report := jsonb_build_object(
    '01_anon_reads_active_zones', CASE WHEN v_anon_zones > 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_anon_reads_zero_addresses', CASE WHEN v_anon_addr = 0 THEN 'PASS' ELSE 'FAIL' END,
    '03_invalid_lat_and_lng_rejected', CASE WHEN v_bad_lat_blocked AND v_bad_lng_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_shipping_fee_independent_of_map_pin', CASE WHEN v_fee_independent_of_pin THEN 'PASS' ELSE 'FAIL' END,
    '05_sunday_rejected_when_not_in_service_days', CASE WHEN v_sunday_blocked_default THEN 'PASS' ELSE 'FAIL' END,
    '06_past_date_rejected', CASE WHEN v_past_date_blocked THEN 'PASS' ELSE 'FAIL' END,
    '07_sunday_accepted_when_in_service_days', CASE WHEN v_sunday_allowed_when_enabled THEN 'PASS' ELSE 'FAIL' END,
    '08_cross_user_preference_blocked', CASE WHEN v_cross_pref_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
