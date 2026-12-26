-- =============================================================================
-- RLS & Functional Test 15: Complete Client-Callable RPC Coverage (10C)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- Menutup seluruh 14 fungsi client-callable yang belum tercakup di 01..13,
-- termasuk pengujian menyeluruh admin_handle_privacy_request pasca migration 0031.
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111015';
  v_ub uuid := '22222222-2222-4222-8222-222222222015';
  v_admin uuid := '22222222-2222-4222-8222-222222222915';
  v_prod uuid;
  v_zone_id uuid;
  v_pr1 uuid;
  v_pr2 uuid;
  v_pr3 uuid;
  v_pr_res public.privacy_requests;
  v_tk public.service_tickets;
  v_wr_id uuid;
  v_wr_res public.warranties;
  v_post_id uuid;
  v_zone_res public.delivery_zones;
  v_cnt int;
  v_rfq_no text;
  v_comm jsonb;
  v_rep_srv jsonb;
  v_loc text;

  c01 boolean := false;
  c02 boolean := false;
  c03 boolean := false;
  c04 boolean := false;
  c05 boolean := false;
  c06 boolean := false;
  c07 boolean := false;
  c08 boolean := false;
  c09 boolean := false;
  c10 boolean := false;
  c11 boolean := false;
  c12 boolean := false;
  c13 boolean := false;
  c14 boolean := false;
  c15 boolean := false;
  c16 boolean := false;
  c17 boolean := false;
  c18 boolean := false;
  c19 boolean := false;
  c20 boolean := false;
  c21 boolean := false;
  c22 boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'user15a@vcom.local', '{}', '{"full_name":"User 15A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'user15b@vcom.local', '{}', '{"full_name":"User 15B"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'admin15@vcom.local', '{}', '{"full_name":"Admin 15"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_prod FROM public.products WHERE is_active = true LIMIT 1;
  SELECT id INTO v_zone_id FROM public.delivery_zones LIMIT 1;

  -- Siapkan 3 privacy_requests untuk menguji semua jalur transisi
  INSERT INTO public.privacy_requests (user_id, type, status, note)
  VALUES (v_ua, 'export', 'open', 'Req 1') RETURNING id INTO v_pr1;
  INSERT INTO public.privacy_requests (user_id, type, status, note)
  VALUES (v_ua, 'delete', 'open', 'Req 2') RETURNING id INTO v_pr2;
  INSERT INTO public.privacy_requests (user_id, type, status, note)
  VALUES (v_ua, 'export', 'open', 'Req 3') RETURNING id INTO v_pr3;

  -- 01. Non-admin ditolak memanggil admin_handle_privacy_request
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_handle_privacy_request(v_pr1, 'in_review', 'hack');
  EXCEPTION WHEN SQLSTATE '42501' THEN c01 := true; END;
  RESET ROLE;

  -- 02. Admin aal1 ditolak memanggil admin_handle_privacy_request (admin_mfa_required = true)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_handle_privacy_request(v_pr1, 'in_review', 'aal1');
  EXCEPTION WHEN SQLSTATE '42501' THEN c02 := true; END;
  RESET ROLE;

  -- Set sesi admin aal2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  -- 03. Transisi tidak sah open -> done ditolak
  BEGIN
    PERFORM public.admin_handle_privacy_request(v_pr1, 'done', 'skip review');
  EXCEPTION WHEN SQLSTATE '22023' THEN c03 := true; END;

  -- 04. Transisi sah open -> in_review (kolom status, note, handled_by benar, handled_at masih NULL, audit log terisi)
  v_pr_res := public.admin_handle_privacy_request(v_pr1, 'in_review', 'Sedang ditinjau');
  RESET ROLE;
  SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
  WHERE action = 'privacy.status' AND entity_type = 'privacy_request' AND entity_id = v_pr1::text AND actor_id = v_admin;
  c04 := (v_pr_res.status = 'in_review' AND v_pr_res.note = 'Sedang ditinjau' AND v_pr_res.handled_by = v_admin AND v_pr_res.handled_at IS NULL AND v_cnt = 1);

  -- 05. Transisi sah in_review -> done (handled_at terisi, audit log bertambah)
  SET LOCAL ROLE authenticated;
  v_pr_res := public.admin_handle_privacy_request(v_pr1, 'done', 'Ekspor selesai');
  RESET ROLE;
  SELECT count(*) INTO v_cnt FROM public.admin_audit_logs
  WHERE action = 'privacy.status' AND entity_type = 'privacy_request' AND entity_id = v_pr1::text;
  c05 := (v_pr_res.status = 'done' AND v_pr_res.note = 'Ekspor selesai' AND v_pr_res.handled_at IS NOT NULL AND v_cnt = 2);

  -- 06. Transisi tidak sah done -> in_review ditolak
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_handle_privacy_request(v_pr1, 'in_review', 'reopen');
  EXCEPTION WHEN SQLSTATE '22023' THEN c06 := true; END;

  -- 07. Transisi sah open -> in_review -> rejected
  PERFORM public.admin_handle_privacy_request(v_pr2, 'in_review', 'Tinjau 2');
  v_pr_res := public.admin_handle_privacy_request(v_pr2, 'rejected', 'Ditolak setelah tinjau');
  c07 := (v_pr_res.status = 'rejected' AND v_pr_res.handled_at IS NOT NULL);

  -- 08. Transisi sah open -> rejected
  v_pr_res := public.admin_handle_privacy_request(v_pr3, 'rejected', 'Ditolak langsung');
  c08 := (v_pr_res.status = 'rejected' AND v_pr_res.handled_at IS NOT NULL);

  -- 09. Transisi tidak sah rejected -> done ditolak
  BEGIN
    PERFORM public.admin_handle_privacy_request(v_pr3, 'done', 'force done');
  EXCEPTION WHEN SQLSTATE '22023' THEN c09 := true; END;
  RESET ROLE;

  -- 10 & 11. add_ticket_photos & cancel_service_ticket
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_tk := public.create_service_ticket('service', 'Laptop', 'Dell', NULL, NULL, 'layar', 'Uji RPC 15 foto dan batal tiket.', 'User 15A', '081200001500');
  v_tk := public.add_ticket_photos(v_tk.id, ARRAY[v_ua::text || '/' || v_tk.id::text || '/foto1.jpg']);
  c10 := (array_length(v_tk.photos, 1) >= 1);
  v_tk := public.cancel_service_ticket(v_tk.id, 'Batal oleh pemilik');
  c11 := (v_tk.status = 'cancelled'::public.ticket_status);
  RESET ROLE;

  -- 12 & 13. admin_extend_warranty & admin_set_warranty_status
  INSERT INTO public.warranties (user_id, product_id, serial_number, start_date, end_date, status)
  VALUES (v_ua, v_prod, 'SN-RPC-15', current_date, current_date + 180, 'active') RETURNING id INTO v_wr_id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_wr_res := public.admin_extend_warranty(v_wr_id, current_date + 365, 'Perpanjangan uji 15');
  c12 := (v_wr_res.end_date = current_date + 365);
  v_wr_res := public.admin_set_warranty_status(v_wr_id, 'void', 'Void uji 15');
  c13 := (v_wr_res.status = 'void');

  -- 14. admin_set_zone_active
  IF v_zone_id IS NOT NULL THEN
    v_zone_res := public.admin_set_zone_active(v_zone_id, false);
    c14 := (v_zone_res.is_active = false);
  END IF;

  -- 15. admin_remove_post
  RESET ROLE;
  INSERT INTO public.posts (slug, title, excerpt, content_md, locale, status, author_id)
  VALUES ('uji-rpc-15-hapus', 'Uji Hapus 15', 'Ringkasan artikel uji 15', 'Konten artikel uji 15 yang cukup panjang untuk memenuhi syarat minimal panjang konten.', 'id', 'draft', v_admin)
  RETURNING id INTO v_post_id;
  SET LOCAL ROLE authenticated;
  c15 := public.admin_remove_post(v_post_id);

  -- 16, 17, 18. admin_report_service, admin_report_timeseries, admin_report_top_products
  v_rep_srv := public.admin_report_service(current_date - 30, current_date);
  c16 := (v_rep_srv IS NOT NULL AND jsonb_typeof(v_rep_srv) = 'object');
  SELECT count(*) INTO v_cnt FROM public.admin_report_timeseries('revenue', current_date - 7, current_date, 'day');
  c17 := (v_cnt >= 0);
  SELECT count(*) INTO v_cnt FROM public.admin_report_top_products(current_date - 30, current_date, 5);
  c18 := (v_cnt >= 0);
  RESET ROLE;

  -- 19, 20, 21, 22. expire_own_stale_orders, generate_rfq_number, get_commerce_public, set_preferred_locale
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_cnt := public.expire_own_stale_orders();
  c19 := (v_cnt >= 0);

  v_rfq_no := public.generate_rfq_number();
  c20 := (v_rfq_no LIKE 'RFQ-%');

  v_comm := public.get_commerce_public();
  c21 := (v_comm IS NOT NULL AND jsonb_typeof(v_comm) = 'object');

  PERFORM public.set_preferred_locale('en');
  RESET ROLE;
  SELECT preferred_locale INTO v_loc FROM public.profiles WHERE id = v_ua;
  c22 := (v_loc = 'en');

  v_report := jsonb_build_object(
    '01_privacy_non_admin_blocked', CASE WHEN c01 THEN 'PASS' ELSE 'FAIL' END,
    '02_privacy_admin_aal1_blocked', CASE WHEN c02 THEN 'PASS' ELSE 'FAIL' END,
    '03_privacy_open_to_done_blocked', CASE WHEN c03 THEN 'PASS' ELSE 'FAIL' END,
    '04_privacy_open_to_in_review_columns_and_audit', CASE WHEN c04 THEN 'PASS' ELSE 'FAIL' END,
    '05_privacy_in_review_to_done_handled_at_and_audit', CASE WHEN c05 THEN 'PASS' ELSE 'FAIL' END,
    '06_privacy_done_to_in_review_blocked', CASE WHEN c06 THEN 'PASS' ELSE 'FAIL' END,
    '07_privacy_in_review_to_rejected_ok', CASE WHEN c07 THEN 'PASS' ELSE 'FAIL' END,
    '08_privacy_open_to_rejected_ok', CASE WHEN c08 THEN 'PASS' ELSE 'FAIL' END,
    '09_privacy_rejected_to_done_blocked', CASE WHEN c09 THEN 'PASS' ELSE 'FAIL' END,
    '10_add_ticket_photos_ok', CASE WHEN c10 THEN 'PASS' ELSE 'FAIL' END,
    '11_cancel_service_ticket_ok', CASE WHEN c11 THEN 'PASS' ELSE 'FAIL' END,
    '12_admin_extend_warranty_ok', CASE WHEN c12 THEN 'PASS' ELSE 'FAIL' END,
    '13_admin_set_warranty_status_ok', CASE WHEN c13 THEN 'PASS' ELSE 'FAIL' END,
    '14_admin_set_zone_active_ok', CASE WHEN c14 THEN 'PASS' ELSE 'FAIL' END,
    '15_admin_remove_post_ok', CASE WHEN c15 THEN 'PASS' ELSE 'FAIL' END,
    '16_admin_report_service_ok', CASE WHEN c16 THEN 'PASS' ELSE 'FAIL' END,
    '17_admin_report_timeseries_ok', CASE WHEN c17 THEN 'PASS' ELSE 'FAIL' END,
    '18_admin_report_top_products_ok', CASE WHEN c18 THEN 'PASS' ELSE 'FAIL' END,
    '19_expire_own_stale_orders_ok', CASE WHEN c19 THEN 'PASS' ELSE 'FAIL' END,
    '20_generate_rfq_number_ok', CASE WHEN c20 THEN 'PASS' ELSE 'FAIL' END,
    '21_get_commerce_public_ok', CASE WHEN c21 THEN 'PASS' ELSE 'FAIL' END,
    '22_set_preferred_locale_ok', CASE WHEN c22 THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
