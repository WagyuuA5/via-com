-- =============================================================================
-- RLS Test 05: Delivery Zones, Coordinates & Schedule Preference (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111105';
  v_ub uuid := '22222222-2222-4222-8222-222222222205';
  v_addr uuid;
  v_prod uuid;
  v_ord public.orders;
  v_sunday date;
  v_anon_zones int;
  v_anon_addr int;
  v_bad_lat_blocked boolean := false;
  v_sunday_blocked boolean := false;
  v_cross_pref_blocked boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls05_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls05_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
  VALUES (v_ua, 'Kantor', 'User A', '081200000051', 'Jl. Sudirman 50', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', -6.2442, 106.7981)
  RETURNING id INTO v_addr;

  BEGIN
    INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code, latitude, longitude)
    VALUES (v_ua, 'Bad', 'User A', '081200000051', 'Jl. Sudirman 51', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190', 99.9, 106.8);
  EXCEPTION WHEN OTHERS THEN
    v_bad_lat_blocked := true;
  END;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_zones FROM public.delivery_zones WHERE is_active = true;
  SELECT count(*) INTO v_anon_addr FROM public.addresses;
  RESET ROLE;

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  UPDATE public.products SET stock_sale = 10 WHERE id = v_prod;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls05');

  v_sunday := ((now() AT TIME ZONE 'Asia/Jakarta')::date + 1);
  WHILE EXTRACT(DOW FROM v_sunday) <> 0 LOOP
    v_sunday := v_sunday + 1;
  END LOOP;

  BEGIN
    PERFORM public.set_delivery_preference(v_ord.id, v_sunday, 'pagi');
  EXCEPTION WHEN OTHERS THEN
    v_sunday_blocked := true;
  END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.set_delivery_preference(v_ord.id, v_sunday + 1, 'siang');
  EXCEPTION WHEN OTHERS THEN
    v_cross_pref_blocked := true;
  END;

  v_report := jsonb_build_object(
    'anon_reads_active_zones', CASE WHEN v_anon_zones > 0 THEN 'PASS' ELSE 'FAIL' END,
    'anon_reads_zero_addresses', CASE WHEN v_anon_addr = 0 THEN 'PASS' ELSE 'FAIL' END,
    'invalid_lat_rejected', CASE WHEN v_bad_lat_blocked THEN 'PASS' ELSE 'FAIL' END,
    'sunday_preference_rejected', CASE WHEN v_sunday_blocked THEN 'PASS' ELSE 'FAIL' END,
    'cross_user_preference_blocked', CASE WHEN v_cross_pref_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
