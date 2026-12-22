-- =============================================================================
-- RLS & Functional Test 18: Delivery Zone fee_confirmed (Fase 13 Bagian 1.1)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_admin uuid := '11111111-1111-4111-8111-111111111118';
  v_user uuid := '22222222-2222-4222-8222-222222222218';
  v_addr uuid;
  v_prod uuid;
  v_ord public.orders;
  v_unconfirmed_rejected boolean := false;
  v_confirmed_accepted boolean := false;
  v_non_admin_blocked boolean := false;
  v_aal1_blocked boolean := false;
  v_bulk_count integer := 0;
  v_audit_exists boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_admin, 'authenticated', 'authenticated', 'rls18_admin@vcom.local', '{}', '{"full_name":"Admin 18"}', now(), now()),
    (v_user, 'authenticated', 'authenticated', 'rls18_user@vcom.local', '{}', '{"full_name":"User 18"}', now(), now());

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (v_admin, 'Admin 18', 'admin'), (v_user, 'User 18', 'user')
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_user, 'Kantor', 'User 18', '081200001818', 'Jl. Sudirman 18', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod, 'sale', 5, 'test-18', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 5 WHERE id = v_prod;

  -- 1. Pastikan zona seed awal berstatus fee_confirmed = false dan create_order menolaknya
  UPDATE public.delivery_zones SET fee_confirmed = false WHERE lower(city) = 'jakarta selatan' AND lower(district) = 'kebayoran baru';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls18-unconfirmed');
  EXCEPTION WHEN OTHERS THEN
    v_unconfirmed_rejected := true;
  END;

  -- 2. Non-admin dilarang memanggil admin_confirm_city_zone_fees
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_confirm_city_zone_fees('Jakarta Selatan', true);
  EXCEPTION WHEN OTHERS THEN
    v_non_admin_blocked := true;
  END;
  RESET ROLE;

  -- 3. Admin aal1 ditolak bila admin_mfa_required = true
  INSERT INTO public.app_settings (key, value, is_public) VALUES ('admin_mfa_required', 'true'::jsonb, false)
  ON CONFLICT (key) DO UPDATE SET value = 'true'::jsonb;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_confirm_city_zone_fees('Jakarta Selatan', true);
  EXCEPTION WHEN OTHERS THEN
    v_aal1_blocked := true;
  END;
  RESET ROLE;

  -- 4. Admin aal2 mengonfirmasi massal kota Jakarta Selatan -> audit log tercatat & create_order berhasil
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_bulk_count := public.admin_confirm_city_zone_fees('Jakarta Selatan', true);
  RESET ROLE;

  SELECT EXISTS (
    SELECT 1 FROM public.admin_audit_logs
    WHERE action = 'delivery_zone_bulk_confirm' AND entity_id = 'Jakarta Selatan'
  ) INTO v_audit_exists;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls18-confirmed');
  v_confirmed_accepted := (v_ord.id IS NOT NULL);

  v_report := jsonb_build_object(
    '01_unconfirmed_zone_rejected_by_create_order', CASE WHEN v_unconfirmed_rejected THEN 'PASS' ELSE 'FAIL' END,
    '02_non_admin_confirm_blocked', CASE WHEN v_non_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '03_admin_aal1_blocked_when_mfa_required', CASE WHEN v_aal1_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_bulk_confirm_city_updates_rows', CASE WHEN v_bulk_count > 0 THEN 'PASS' ELSE 'FAIL' END,
    '05_bulk_confirm_writes_audit_log', CASE WHEN v_audit_exists THEN 'PASS' ELSE 'FAIL' END,
    '06_confirmed_zone_accepted_by_create_order', CASE WHEN v_confirmed_accepted THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
