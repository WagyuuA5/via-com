-- =============================================================================
-- RLS Test 06: Service Tickets & Warranties — Deep Regression (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111106';
  v_ub uuid := '22222222-2222-4222-8222-222222222206';
  v_tk public.service_tickets;
  v_tk_claim public.service_tickets;
  v_wr_id uuid;
  v_wr_expired uuid;
  v_wr_other uuid;
  v_rfq_pending uuid;
  v_prod uuid;
  v_addr uuid;
  v_ord public.orders;
  v_anon_tk int;
  v_anon_wr int;
  v_direct_ins_blocked boolean := false;
  v_status_tamper_blocked boolean := false;
  v_rows int := 0;
  v_b_note_blocked boolean := false;
  v_ticket_rate_6th_blocked boolean := false;
  v_ticket_rate_11th_24h_blocked boolean := false;
  v_claim_other_wr_blocked boolean := false;
  v_claim_expired_wr_blocked boolean := false;
  v_bad_rfq_ticket_blocked boolean := false;
  v_global_wr_rate_limited boolean := false;
  v_rate_limited boolean;
  v_uniform_not_found boolean := false;
  v_link_ok boolean := false;
  v_claim_ok boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls06_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls06_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod, 'sale', 5, 'test-06', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 5 WHERE id = v_prod;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ua, 'Kantor', 'User A', '081200000061', 'Jl. Sudirman 60', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'rls06-ord');
  UPDATE public.orders SET status = 'delivered', payment_status = 'paid' WHERE id = v_ord.id;

  -- Tanam garansi belum tertaut untuk uji link_warranty_to_account + klaim E2E
  INSERT INTO public.warranties (user_id, product_id, order_id, serial_number, start_date, end_date, status)
  VALUES (NULL, v_prod, v_ord.id, 'SN-RLS06-UNLINKED', current_date - 10, current_date + 355, 'active')
  RETURNING id INTO v_wr_id;

  INSERT INTO public.warranties (user_id, product_id, order_id, serial_number, start_date, end_date, status)
  VALUES (v_ua, v_prod, v_ord.id, 'SN-RLS06-EXPIRED', current_date - 400, current_date - 10, 'expired')
  RETURNING id INTO v_wr_expired;

  INSERT INTO public.warranties (user_id, product_id, order_id, serial_number, start_date, end_date, status)
  VALUES (v_ub, v_prod, NULL, 'SN-RLS06-OTHER', current_date - 10, current_date + 300, 'active')
  RETURNING id INTO v_wr_other;

  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_ua, 'PT Sub06', 'User A', 'a@rls6.id', '081200000061', 'Jl. X', 'Jakarta Selatan', 30, 'submitted')
  RETURNING id INTO v_rfq_pending;

  -- 1. Buat tiket servis via RPC
  v_tk := public.create_service_ticket('service', 'Laptop', 'Lenovo', NULL, NULL, 'layar', 'Layar berkedip parah pada pengujian regresi RLS 06.', 'User A', '081200000061');

  -- 2. Direct INSERT & status tamper ditolak
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.service_tickets (user_id, device_type, brand, issue_description)
    VALUES (v_ua, 'Laptop', 'HP', 'Insert langsung tanpa RPC harus ditolak.');
  EXCEPTION WHEN OTHERS THEN
    v_direct_ins_blocked := true;
  END;
  BEGIN
    UPDATE public.service_tickets SET status = 'closed' WHERE id = v_tk.id;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 0 THEN v_status_tamper_blocked := true; END IF;
  EXCEPTION WHEN OTHERS THEN
    v_status_tamper_blocked := true;
  END;
  RESET ROLE;

  -- 3. link_warranty_to_account + buat klaim garansi E2E
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  PERFORM public.link_warranty_to_account('SN-RLS06-UNLINKED', v_ord.order_number);
  SELECT (user_id = v_ua) INTO v_link_ok FROM public.warranties WHERE id = v_wr_id;

  v_tk_claim := public.create_service_ticket('warranty_claim', 'Laptop', 'Lenovo', 'T14', 'SN-RLS06-UNLINKED', 'layar', 'Klaim garansi E2E unit tidak menyala.', 'User A', '081200000061', 'antar_sendiri', NULL, NULL, v_wr_id, NULL);
  v_claim_ok := (v_tk_claim.ticket_type = 'warranty_claim' AND v_tk_claim.warranty_id = v_wr_id);

  -- Klaim dengan garansi orang lain, garansi expired, atau RFQ belum accepted ditolak
  BEGIN
    PERFORM public.create_service_ticket('warranty_claim', 'Laptop', 'Lenovo', 'T14', 'SN-RLS06-OTHER', 'layar', 'Klaim garansi milik orang lain harus ditolak.', 'User A', '081200000061', 'antar_sendiri', NULL, NULL, v_wr_other, NULL);
  EXCEPTION WHEN OTHERS THEN
    v_claim_other_wr_blocked := true;
  END;
  BEGIN
    PERFORM public.create_service_ticket('warranty_claim', 'Laptop', 'Lenovo', 'T14', 'SN-RLS06-EXPIRED', 'layar', 'Klaim garansi kedaluwarsa harus ditolak.', 'User A', '081200000061', 'antar_sendiri', NULL, NULL, v_wr_expired, NULL);
  EXCEPTION WHEN OTHERS THEN
    v_claim_expired_wr_blocked := true;
  END;
  BEGIN
    PERFORM public.create_service_ticket('service', 'Laptop', 'Lenovo', 'T14', NULL, 'layar', 'Tiket dengan RFQ belum accepted harus ditolak.', 'User A', '081200000061', 'antar_sendiri', NULL, NULL, NULL, v_rfq_pending);
  EXCEPTION WHEN OTHERS THEN
    v_bad_rfq_ticket_blocked := true;
  END;

  -- 4. Batas laju tiket servis: maks 5 tiket aktif (open) sekaligus -> ke-6 ditolak
  FOR i IN 1..3 LOOP
    PERFORM public.create_service_ticket('service', 'Laptop', 'HP', NULL, NULL, 'lainnya', 'Tiket batas laju ke-' || i || ' minimal 20 karakter.', 'User A', '081200000061');
  END LOOP;
  BEGIN
    PERFORM public.create_service_ticket('service', 'Laptop', 'HP', NULL, NULL, 'lainnya', 'Tiket ke-6 harus ditolak batas laju.', 'User A', '081200000061');
  EXCEPTION WHEN OTHERS THEN
    v_ticket_rate_6th_blocked := true;
  END;

  -- Tutup 5 tiket aktif untuk menguji batas 10 tiket per 24 jam -> ke-11 ditolak
  UPDATE public.service_tickets SET status = 'closed' WHERE user_id = v_ua AND status = 'open';
  FOR i IN 1..5 LOOP
    PERFORM public.create_service_ticket('service', 'Laptop', 'Dell', NULL, NULL, 'lainnya', 'Tiket 24 jam batch 2 ke-' || i || ' minimal 20 karakter.', 'User A', '081200000061');
  END LOOP;
  UPDATE public.service_tickets SET status = 'closed' WHERE user_id = v_ua AND status = 'open';
  BEGIN
    PERFORM public.create_service_ticket('service', 'Laptop', 'Dell', NULL, NULL, 'lainnya', 'Tiket ke-11 dalam 24 jam harus ditolak.', 'User A', '081200000061');
  EXCEPTION WHEN OTHERS THEN
    v_ticket_rate_11th_24h_blocked := true;
  END;

  -- 5. User B diblokir menambah catatan ke tiket User A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.add_ticket_note(v_tk.id, 'hack note');
  EXCEPTION WHEN OTHERS THEN
    v_b_note_blocked := true;
  END;

  -- 6. Anon tidak bisa baca tiket/garansi; respons seragam not_found; batas laju garansi
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_tk FROM public.service_tickets;
  SELECT count(*) INTO v_anon_wr FROM public.warranties;
  v_uniform_not_found := (public.check_warranty_by_serial('SN-TIDAK-ADA-999', 'rls06_hash_nf') ->> 'found') = 'false';
  FOR i IN 1..10 LOOP
    PERFORM public.check_warranty_by_serial('DEMO-SN-1001', 'rls06_hash_limit');
  END LOOP;
  v_rate_limited := (public.check_warranty_by_serial('DEMO-SN-1001', 'rls06_hash_limit') ->> 'rate_limited')::boolean;
  RESET ROLE;

  -- Uji batas global 300/10m (simulasi 300 baris di warranty_lookup_attempts)
  INSERT INTO public.warranty_lookup_attempts (client_hash)
  SELECT 'global_sim_' || g FROM generate_series(1, 300) AS g;
  SET LOCAL ROLE anon;
  v_global_wr_rate_limited := (public.check_warranty_by_serial('DEMO-SN-1001', 'fresh_hash_after_300') ->> 'rate_limited')::boolean;
  RESET ROLE;

  v_report := jsonb_build_object(
    '01_anon_reads_zero_tickets_and_warranties', CASE WHEN v_anon_tk = 0 AND v_anon_wr = 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_direct_ticket_insert_blocked', CASE WHEN v_direct_ins_blocked THEN 'PASS' ELSE 'FAIL' END,
    '03_direct_ticket_status_tamper_blocked', CASE WHEN v_status_tamper_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_cross_user_ticket_note_blocked', CASE WHEN v_b_note_blocked THEN 'PASS' ELSE 'FAIL' END,
    '05_ticket_open_limit_5_blocked', CASE WHEN v_ticket_rate_6th_blocked THEN 'PASS' ELSE 'FAIL' END,
    '06_ticket_24h_limit_10_blocked', CASE WHEN v_ticket_rate_11th_24h_blocked THEN 'PASS' ELSE 'FAIL' END,
    '07_warranty_uniform_not_found_response', CASE WHEN v_uniform_not_found THEN 'PASS' ELSE 'FAIL' END,
    '08_warranty_lookup_rate_limit_works', CASE WHEN v_rate_limited THEN 'PASS' ELSE 'FAIL' END,
    '09_link_warranty_and_claim_e2e', CASE WHEN v_link_ok AND v_claim_ok THEN 'PASS' ELSE 'FAIL' END,
    '10_claim_other_user_warranty_blocked', CASE WHEN v_claim_other_wr_blocked THEN 'PASS' ELSE 'FAIL' END,
    '11_claim_expired_warranty_blocked', CASE WHEN v_claim_expired_wr_blocked THEN 'PASS' ELSE 'FAIL' END,
    '12_ticket_non_accepted_rfq_blocked', CASE WHEN v_bad_rfq_ticket_blocked THEN 'PASS' ELSE 'FAIL' END,
    '13_warranty_global_300_rate_limit_works', CASE WHEN v_global_wr_rate_limited THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
