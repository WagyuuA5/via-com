-- =============================================================================
-- RLS Test 02: Catalog (categories, products, rental_items) (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111102';
  v_cat uuid;
  v_inactive_prod uuid;
  v_anon_active int;
  v_anon_inactive int;
  v_user_ins_blocked boolean := false;
  v_user_upd_rows int;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (v_ua, 'authenticated', 'authenticated', 'rls02_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now());

  SELECT id INTO v_cat FROM public.categories LIMIT 1;
  INSERT INTO public.products (category_id, name, slug, brand, is_for_sale, sale_price, is_active)
  VALUES (v_cat, 'Hidden Test Product', 'hidden-test-prod-rls02', 'Lenovo', true, 10000000, false)
  RETURNING id INTO v_inactive_prod;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_active FROM public.products WHERE is_active = true;
  SELECT count(*) INTO v_anon_inactive FROM public.products WHERE id = v_inactive_prod;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.products (category_id, name, slug, brand, is_active)
    VALUES (v_cat, 'Illegal Insert', 'illegal-ins-rls02', 'HP', true);
  EXCEPTION WHEN OTHERS THEN
    v_user_ins_blocked := true;
  END;
  UPDATE public.products SET sale_price = 1 WHERE is_active = true;
  GET DIAGNOSTICS v_user_upd_rows = ROW_COUNT;
  RESET ROLE;

  v_report := jsonb_build_object(
    'anon_reads_active_products', CASE WHEN v_anon_active > 0 THEN 'PASS' ELSE 'FAIL' END,
    'anon_blocked_from_inactive_products', CASE WHEN v_anon_inactive = 0 THEN 'PASS' ELSE 'FAIL' END,
    'non_admin_insert_blocked', CASE WHEN v_user_ins_blocked THEN 'PASS' ELSE 'FAIL' END,
    'non_admin_update_zero_rows', CASE WHEN v_user_upd_rows = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
