-- =============================================================================
-- RLS & RPC Test 08: Phase 9A Admin Foundation, Catalog & Settings (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- Covers:
--   G.1: anon & normal user blocked from admin RPCs & admin tables; anon only reads is_public=true settings
--   G.2: admin_audit_logs append-only (UPDATE/DELETE blocked) + admin RPCs write audit entries
--   G.3: is_admin() MFA enforcement (admin_mfa_required=true rejects aal1, accepts aal2; false accepts aal1)
--   G.4: admin_upsert_product atomicity (rental_items failure rolls back product insert)
--   G.5: admin_adjust_stock rejects negative stock & stock_available > stock_total
--   G.6: duplicate slug blocked, delete category with products blocked, delete product referenced by order_items blocked
--   G.8: admin_set_setting rejects unknown key and invalid value type
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111901';
  v_admin uuid := '22222222-2222-4222-8222-222222222902';

  -- G.1
  v_anon_private_settings int;
  v_anon_public_settings int;
  v_user_rpc_blocked boolean := false;
  v_user_write_prod_blocked boolean := false;
  v_user_write_cat_blocked boolean := false;
  v_user_write_stock_blocked boolean := false;
  v_user_write_settings_blocked boolean := false;
  v_user_read_audit_cnt int;
  v_upd_rows int := 0;

  -- G.2
  v_audit_update_blocked boolean := false;
  v_audit_delete_blocked boolean := false;
  v_audit_cnt_before int;
  v_audit_cnt_after int;

  -- G.3
  v_is_admin_mfa_off_aal1 boolean;
  v_is_admin_mfa_on_aal1 boolean;
  v_is_admin_mfa_on_aal2 boolean;
  v_rpc_mfa_on_aal1_blocked boolean := false;

  -- G.4
  v_cat public.categories;
  v_prod public.products;
  v_atomic_failed boolean := false;
  v_atomic_orphan_cnt int;

  -- G.5
  v_neg_sale_blocked boolean := false;
  v_neg_rental_blocked boolean := false;
  v_stock_ok jsonb;

  -- G.6
  v_dup_slug_blocked boolean := false;
  v_del_cat_blocked boolean := false;
  v_order_id uuid;
  v_del_prod_ref_blocked boolean := false;

  -- G.8
  v_unknown_key_blocked boolean := false;
  v_bad_type_blocked boolean := false;

  v_report jsonb;
BEGIN
  -- Setup users (admin promoted as superuser/postgres inside rollback-safe block)
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'rls08_user@vcom.local', '{}', '{"full_name":"Normal User"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'rls08_admin@vcom.local', '{}', '{"full_name":"Admin User"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;

  -- Ensure clean baseline for admin_mfa_required = false inside this test transaction
  UPDATE public.app_settings SET value = 'false'::jsonb WHERE key = 'admin_mfa_required';

  -- =========================================================================
  -- G.1: Anon & Normal User Isolation
  -- =========================================================================
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_private_settings FROM public.app_settings WHERE is_public = false;
  SELECT count(*) INTO v_anon_public_settings FROM public.app_settings WHERE is_public = true;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_user_read_audit_cnt FROM public.admin_audit_logs;

  BEGIN
    PERFORM public.admin_upsert_category(NULL, 'Hack Cat', 'hack-cat', NULL, 0, true);
  EXCEPTION WHEN OTHERS THEN
    v_user_rpc_blocked := true;
  END;

  BEGIN
    INSERT INTO public.products (name, slug, brand) VALUES ('Hack Prod', 'hack-prod', 'Test');
  EXCEPTION WHEN OTHERS THEN
    v_user_write_prod_blocked := true;
  END;

  BEGIN
    INSERT INTO public.categories (name, slug) VALUES ('Hack Cat 2', 'hack-cat-2');
  EXCEPTION WHEN OTHERS THEN
    v_user_write_cat_blocked := true;
  END;

  BEGIN
    INSERT INTO public.stock_movements (product_id, kind, delta, reason)
    VALUES (gen_random_uuid(), 'sale', 5, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_user_write_stock_blocked := true;
  END;

  BEGIN
    UPDATE public.app_settings SET value = 'false'::jsonb WHERE key = 'admin_mfa_required';
    GET DIAGNOSTICS v_upd_rows = ROW_COUNT;
    IF v_upd_rows = 0 THEN
      v_user_write_settings_blocked := true;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_user_write_settings_blocked := true;
  END;
  RESET ROLE;

  -- =========================================================================
  -- G.3: MFA Enforcement (is_admin + admin RPC)
  -- =========================================================================
  -- Case 1: admin_mfa_required = false + aal1 -> allowed
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  v_is_admin_mfa_off_aal1 := public.is_admin();
  RESET ROLE;

  -- Case 2: admin_mfa_required = true + aal1 -> rejected
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  v_is_admin_mfa_on_aal1 := public.is_admin();
  BEGIN
    PERFORM public.admin_upsert_category(NULL, 'Blocked MFA', 'blocked-mfa', NULL, 0, true);
  EXCEPTION WHEN OTHERS THEN
    v_rpc_mfa_on_aal1_blocked := true;
  END;
  RESET ROLE;

  -- Case 3: admin_mfa_required = true + aal2 -> allowed
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_is_admin_mfa_on_aal2 := public.is_admin();

  -- =========================================================================
  -- G.2 & G.4 & G.5 & G.6 & G.8 as verified AAL2 admin
  -- =========================================================================
  SELECT count(*) INTO v_audit_cnt_before FROM public.admin_audit_logs;

  v_cat := public.admin_upsert_category(NULL, 'Workstation Uji 9A', 'workstation-uji-9a', NULL, 10, true);

  SELECT count(*) INTO v_audit_cnt_after FROM public.admin_audit_logs;

  -- G.4: Atomicity test (invalid stock_available > stock_total in rental_items should roll back product)
  BEGIN
    PERFORM public.admin_upsert_product(jsonb_build_object(
      'name', 'Produk Atomik Gagal',
      'slug', 'produk-atomik-gagal-9a',
      'brand', 'Lenovo',
      'category_id', v_cat.id,
      'is_for_sale', true,
      'sale_price', 10000000,
      'stock_sale', 2,
      'is_for_rent', true,
      'is_active', true,
      'price_per_day', 100000,
      'price_per_month', 1000000,
      'min_qty', 1,
      'min_duration_days', 1,
      'stock_total', 2,
      'stock_available', 5
    ));
  EXCEPTION WHEN OTHERS THEN
    v_atomic_failed := true;
  END;

  -- Valid product creation
  v_prod := public.admin_upsert_product(jsonb_build_object(
    'name', 'ThinkPad Uji 9A',
    'slug', 'thinkpad-uji-9a',
    'brand', 'Lenovo',
    'category_id', v_cat.id,
    'is_for_sale', true,
    'sale_price', 15000000,
    'stock_sale', 3,
    'is_for_rent', true,
    'is_active', true,
    'price_per_day', 120000,
    'price_per_month', 1200000,
    'min_qty', 1,
    'min_duration_days', 1,
    'stock_total', 4,
    'stock_available', 4
  ));

  -- G.5: Stock adjustments
  BEGIN
    PERFORM public.admin_adjust_stock(v_prod.id, 'sale', -10, 'Uji stok negatif');
  EXCEPTION WHEN OTHERS THEN
    v_neg_sale_blocked := true;
  END;

  BEGIN
    PERFORM public.admin_adjust_stock(v_prod.id, 'rental', -10, 'Uji stok sewa negatif');
  EXCEPTION WHEN OTHERS THEN
    v_neg_rental_blocked := true;
  END;

  v_stock_ok := public.admin_adjust_stock(v_prod.id, 'sale', 2, 'Tambah stok uji 9A');

  -- G.6: Duplicate slug & category delete guard
  BEGIN
    PERFORM public.admin_upsert_product(jsonb_build_object(
      'name', 'Duplikat Slug',
      'slug', 'thinkpad-uji-9a',
      'brand', 'Lenovo',
      'category_id', v_cat.id,
      'is_for_sale', true,
      'sale_price', 5000000,
      'stock_sale', 1,
      'is_for_rent', false,
      'is_active', true
    ));
  EXCEPTION WHEN OTHERS THEN
    v_dup_slug_blocked := true;
  END;

  BEGIN
    PERFORM public.admin_delete_category(v_cat.id);
  EXCEPTION WHEN OTHERS THEN
    v_del_cat_blocked := true;
  END;

  -- G.8: Settings validation
  BEGIN
    PERFORM public.admin_set_setting('unknown_key_9a', '{"a":1}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_unknown_key_blocked := true;
  END;

  BEGIN
    PERFORM public.admin_set_setting('low_stock_threshold', '"bukan-angka"'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_bad_type_blocked := true;
  END;

  RESET ROLE;

  -- Check G.4 orphan count as postgres
  SELECT count(*) INTO v_atomic_orphan_cnt FROM public.products WHERE slug = 'produk-atomik-gagal-9a';

  -- Check G.2 append-only trigger even as postgres
  BEGIN
    UPDATE public.admin_audit_logs SET summary = 'Tampered' WHERE id = (SELECT id FROM public.admin_audit_logs LIMIT 1);
  EXCEPTION WHEN OTHERS THEN
    v_audit_update_blocked := true;
  END;

  BEGIN
    DELETE FROM public.admin_audit_logs WHERE id = (SELECT id FROM public.admin_audit_logs LIMIT 1);
  EXCEPTION WHEN OTHERS THEN
    v_audit_delete_blocked := true;
  END;

  -- G.6: Product referenced by order_items cannot be deleted
  INSERT INTO public.orders (
    user_id, order_number, status, payment_status, subtotal, shipping_fee, payment_code, total, expires_at
  ) VALUES (
    v_user, 'VCOM-TEST-9A-001', 'pending', 'unpaid', 15000000, 0, 123, 15000123, now() + interval '24 hours'
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id, product_id, name_snapshot, price_snapshot, qty
  ) VALUES (
    v_order_id, v_prod.id, v_prod.name, 15000000, 1
  );

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_delete_product(v_prod.id);
  EXCEPTION WHEN OTHERS THEN
    v_del_prod_ref_blocked := true;
  END;
  RESET ROLE;

  v_report := jsonb_build_object(
    'G1_anon_zero_private_settings', CASE WHEN v_anon_private_settings = 0 AND v_anon_public_settings >= 2 THEN 'PASS' ELSE 'FAIL' END,
    'G1_user_zero_audit_logs', CASE WHEN v_user_read_audit_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'G1_user_blocked_admin_rpc_and_writes', CASE WHEN v_user_rpc_blocked AND v_user_write_prod_blocked AND v_user_write_cat_blocked AND v_user_write_stock_blocked AND v_user_write_settings_blocked THEN 'PASS' ELSE 'FAIL' END,
    'G2_audit_append_only_enforced', CASE WHEN v_audit_update_blocked AND v_audit_delete_blocked THEN 'PASS' ELSE 'FAIL' END,
    'G2_admin_rpc_writes_audit_log', CASE WHEN v_audit_cnt_after > v_audit_cnt_before THEN 'PASS' ELSE 'FAIL' END,
    'G3_mfa_off_aal1_allowed', CASE WHEN v_is_admin_mfa_off_aal1 THEN 'PASS' ELSE 'FAIL' END,
    'G3_mfa_on_aal1_rejected', CASE WHEN NOT v_is_admin_mfa_on_aal1 AND v_rpc_mfa_on_aal1_blocked THEN 'PASS' ELSE 'FAIL' END,
    'G3_mfa_on_aal2_allowed', CASE WHEN v_is_admin_mfa_on_aal2 THEN 'PASS' ELSE 'FAIL' END,
    'G4_upsert_product_atomic_rollback', CASE WHEN v_atomic_failed AND v_atomic_orphan_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'G5_adjust_stock_guards_and_movement', CASE WHEN v_neg_sale_blocked AND v_neg_rental_blocked AND (v_stock_ok ->> 'new_stock')::int = 5 THEN 'PASS' ELSE 'FAIL' END,
    'G6_dup_slug_and_delete_guards', CASE WHEN v_dup_slug_blocked AND v_del_cat_blocked AND v_del_prod_ref_blocked THEN 'PASS' ELSE 'FAIL' END,
    'G8_set_setting_whitelist_and_types', CASE WHEN v_unknown_key_blocked AND v_bad_type_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
