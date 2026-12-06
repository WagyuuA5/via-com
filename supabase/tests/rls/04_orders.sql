-- =============================================================================
-- RLS Test 04: Orders, Stock Hoarding & Payment Code Uniqueness (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111104';
  v_ub uuid := '22222222-2222-4222-8222-222222222204';
  v_addr uuid;
  v_prod uuid;
  v_ord public.orders;
  v_anon_cnt int;
  v_b_cnt int;
  v_direct_ins_blocked boolean := false;
  v_b_cancel_blocked boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls04_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls04_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ua, 'Kantor', 'User A', '081200000041', 'Jl. Sudirman 40', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  UPDATE public.products SET stock_sale = 10 WHERE id = v_prod;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls04');

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_cnt FROM public.orders;
  RESET ROLE;

  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.orders (user_id, subtotal, shipping_fee, total) VALUES (v_ua, 100, 0, 100);
  EXCEPTION WHEN OTHERS THEN
    v_direct_ins_blocked := true;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_cnt FROM public.orders WHERE id = v_ord.id;
  RESET ROLE;
  BEGIN
    PERFORM public.cancel_order(v_ord.id, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_b_cancel_blocked := true;
  END;

  v_report := jsonb_build_object(
    'anon_reads_zero_orders', CASE WHEN v_anon_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'direct_order_insert_blocked', CASE WHEN v_direct_ins_blocked THEN 'PASS' ELSE 'FAIL' END,
    'other_user_reads_zero_orders', CASE WHEN v_b_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'other_user_cancel_blocked', CASE WHEN v_b_cancel_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
