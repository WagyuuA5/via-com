-- =============================================================================
-- RLS Test 04: Orders, Stock Hoarding, Payment Code & Ledger — Deep Regression
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111104';
  v_ub uuid := '22222222-2222-4222-8222-222222222204';
  v_addr_a uuid;
  v_addr_out uuid;
  v_addr_b uuid;
  v_prod uuid;
  v_real_price numeric;
  v_real_name text;
  v_ord1 public.orders;
  v_ord2 public.orders;
  v_ord3 public.orders;
  v_ord_b public.orders;
  v_anon_cnt int;
  v_b_cnt int;
  v_direct_ins_blocked boolean := false;
  v_direct_upd_blocked boolean := false;
  v_direct_del_blocked boolean := false;
  v_rows int := 0;
  v_b_cancel_blocked boolean := false;
  v_fake_price_ignored boolean := false;
  v_oversell_blocked boolean := false;
  v_cancel_restored_and_logged boolean := false;
  v_paid_cancel_blocked boolean := false;
  v_bad_proof_path_blocked boolean := false;
  v_e2e_delivered_events boolean := false;
  v_out_of_zone_blocked boolean := false;
  v_other_addr_blocked boolean := false;
  v_limit_20_units_blocked boolean := false;
  v_limit_5_pending_blocked boolean := false;
  v_unique_payment_codes boolean := false;
  v_stale_release_for_other_ok boolean := false;
  v_reconcile_zero_diff boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls04_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls04_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ua, 'Kantor A', 'User A', '081200000041', 'Jl. Sudirman 40', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr_a;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ua, 'Luar Zona', 'User A', '081200000041', 'Jl. Antah', 'Kecamatan Fiktif', 'Kota Fiktif', 'Provinsi Fiktif', '99999')
  RETURNING id INTO v_addr_out;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ub, 'Kantor B', 'User B', '081200000042', 'Jl. Thamrin 10', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr_b;

  SELECT id, sale_price, name INTO v_prod, v_real_price, v_real_name
  FROM public.products
  WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL
  LIMIT 1;

  -- Sinkronkan stok uji lewat stock_movements agar rekonsiliasi tetap akurat
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  SELECT v_prod, 'sale', (1 - stock_sale), 'test-04-set-1', NULL FROM public.products WHERE id = v_prod;
  UPDATE public.products SET stock_sale = 1 WHERE id = v_prod;

  -- 1. Harga & nama palsu diabaikan; overselling saat stok 1 ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord1 := public.create_order(
    v_addr_a,
    jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1, 'price', 1, 'name', 'PALSU')),
    'rls04-1'
  );
  SELECT (oi.price_snapshot = v_real_price AND oi.name_snapshot = v_real_name)
  INTO v_fake_price_ignored
  FROM public.order_items oi WHERE oi.order_id = v_ord1.id;

  BEGIN
    PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'oversell');
  EXCEPTION WHEN OTHERS THEN
    v_oversell_blocked := true;
  END;

  -- 2. Pesanan kedaluwarsa milik A melepas stok saat B memesan unit terakhir
  UPDATE public.orders SET expires_at = now() - interval '2 minutes' WHERE id = v_ord1.id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  v_ord_b := public.create_order(v_addr_b, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'take-released');
  v_stale_release_for_other_ok := (v_ord_b.id IS NOT NULL)
    AND EXISTS (SELECT 1 FROM public.orders WHERE id = v_ord1.id AND status = 'cancelled')
    AND EXISTS (SELECT 1 FROM public.stock_movements WHERE reason = 'expire:' || v_ord1.order_number AND delta = 1);

  -- 3. cancel_order mengembalikan stok dan mencatat ke stock_movements
  PERFORM public.cancel_order(v_ord_b.id, 'batal uji');
  v_cancel_restored_and_logged := EXISTS (
    SELECT 1 FROM public.stock_movements WHERE reason = 'cancel:' || v_ord_b.order_number AND delta = 1
  );

  -- Tambah stok uji menjadi 40 (via movement) untuk uji batas penimbunan & payment_code
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  VALUES (v_prod, 'sale', 39, 'test-04-add-39', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 39 WHERE id = v_prod;

  -- 4. Anon = 0, direct INSERT/UPDATE/DELETE ditolak, cross-user ditolak
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_cnt FROM public.orders;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.orders (user_id, subtotal, shipping_fee, total) VALUES (v_ua, 100, 0, 100);
  EXCEPTION WHEN OTHERS THEN
    v_direct_ins_blocked := true;
  END;
  BEGIN
    UPDATE public.orders SET status = 'delivered' WHERE id = v_ord1.id;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 0 THEN v_direct_upd_blocked := true; END IF;
  EXCEPTION WHEN OTHERS THEN
    v_direct_upd_blocked := true;
  END;
  BEGIN
    DELETE FROM public.orders WHERE id = v_ord1.id;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 0 THEN v_direct_del_blocked := true; END IF;
  EXCEPTION WHEN OTHERS THEN
    v_direct_del_blocked := true;
  END;
  RESET ROLE;

  -- 5. Area di luar zona & alamat milik orang lain ditolak
  BEGIN
    PERFORM public.create_order(v_addr_out, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'out');
  EXCEPTION WHEN OTHERS THEN
    v_out_of_zone_blocked := true;
  END;
  BEGIN
    PERFORM public.create_order(v_addr_b, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'other-addr');
  EXCEPTION WHEN OTHERS THEN
    v_other_addr_blocked := true;
  END;

  -- 6. Dua pesanan terbuka dengan dasar sama punya payment_code unik
  v_ord2 := public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'pc1');
  v_ord3 := public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'pc2');
  v_unique_payment_codes := (v_ord2.payment_code IS DISTINCT FROM v_ord3.payment_code);

  -- User B tidak bisa baca atau batal pesanan User A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_cnt FROM public.orders WHERE id = v_ord2.id;
  RESET ROLE;
  BEGIN
    PERFORM public.cancel_order(v_ord2.id, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_b_cancel_blocked := true;
  END;

  -- 7. Batas 20 unit pending per user ditolak (sudah 2 unit pending, pesan 19 lagi = 21 -> ditolak)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 19)), 'hoard21');
  EXCEPTION WHEN OTHERS THEN
    v_limit_20_units_blocked := true;
  END;

  -- 8. Batas 5 pesanan pending per user (sudah 2, tambah 3 = 5, yang ke-6 ditolak)
  PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'p3');
  PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'p4');
  PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'p5');
  BEGIN
    PERFORM public.create_order(v_addr_a, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'p6');
  EXCEPTION WHEN OTHERS THEN
    v_limit_5_pending_blocked := true;
  END;

  -- 9. submit_payment_proof menolak path di luar folder pemilik; pembatalan pesanan paid ditolak; E2E sampai delivered
  BEGIN
    PERFORM public.submit_payment_proof(v_ord2.id, v_ub::text || '/' || v_ord2.id::text || '/curang.jpg');
  EXCEPTION WHEN OTHERS THEN
    v_bad_proof_path_blocked := true;
  END;

  UPDATE public.orders SET payment_status = 'paid', status = 'processing' WHERE id = v_ord2.id;
  BEGIN
    PERFORM public.cancel_order(v_ord2.id, 'batal setelah paid');
  EXCEPTION WHEN OTHERS THEN
    v_paid_cancel_blocked := true;
  END;
  UPDATE public.orders SET status = 'shipped' WHERE id = v_ord2.id;
  UPDATE public.orders SET status = 'delivered' WHERE id = v_ord2.id;
  v_e2e_delivered_events := (SELECT count(*) FROM public.orders_events WHERE order_id = v_ord2.id) >= 3;

  -- 10. Rekonsiliasi stok 0 selisih
  PERFORM set_config('request.jwt.claims', '', true);
  SELECT (count(*) = 0) INTO v_reconcile_zero_diff FROM public.reconcile_sale_stock() WHERE diff <> 0;

  v_report := jsonb_build_object(
    '01_anon_reads_zero_orders', CASE WHEN v_anon_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_direct_insert_update_delete_blocked', CASE WHEN v_direct_ins_blocked AND v_direct_upd_blocked AND v_direct_del_blocked THEN 'PASS' ELSE 'FAIL' END,
    '03_other_user_reads_zero_and_cancel_blocked', CASE WHEN v_b_cnt = 0 AND v_b_cancel_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_fake_price_and_name_ignored', CASE WHEN v_fake_price_ignored THEN 'PASS' ELSE 'FAIL' END,
    '05_overselling_blocked_at_stock_1', CASE WHEN v_oversell_blocked THEN 'PASS' ELSE 'FAIL' END,
    '06_stale_order_releases_stock_for_other_buyer', CASE WHEN v_stale_release_for_other_ok THEN 'PASS' ELSE 'FAIL' END,
    '07_cancel_restores_stock_and_logs_movement', CASE WHEN v_cancel_restored_and_logged THEN 'PASS' ELSE 'FAIL' END,
    '08_out_of_zone_and_other_address_blocked', CASE WHEN v_out_of_zone_blocked AND v_other_addr_blocked THEN 'PASS' ELSE 'FAIL' END,
    '09_payment_code_unique_on_open_orders', CASE WHEN v_unique_payment_codes THEN 'PASS' ELSE 'FAIL' END,
    '10_pending_20_units_hoarding_blocked', CASE WHEN v_limit_20_units_blocked THEN 'PASS' ELSE 'FAIL' END,
    '11_pending_5_orders_limit_blocked', CASE WHEN v_limit_5_pending_blocked THEN 'PASS' ELSE 'FAIL' END,
    '12_paid_order_customer_cancel_blocked', CASE WHEN v_paid_cancel_blocked THEN 'PASS' ELSE 'FAIL' END,
    '13_stock_reconciliation_zero_diff', CASE WHEN v_reconcile_zero_diff THEN 'PASS' ELSE 'FAIL' END,
    '14_payment_proof_outside_owner_folder_blocked', CASE WHEN v_bad_proof_path_blocked THEN 'PASS' ELSE 'FAIL' END,
    '15_e2e_delivered_with_orders_events', CASE WHEN v_e2e_delivered_events THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
