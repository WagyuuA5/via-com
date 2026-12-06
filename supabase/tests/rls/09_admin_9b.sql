-- =============================================================================
-- RLS & RPC Test 09: Phase 9B Admin Transactions (RFQ, Orders, Delivery)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- Covers D.1 through D.12
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111921';
  v_other uuid := '11111111-1111-4111-8111-111111111922';
  v_admin uuid := '22222222-2222-4222-8222-222222222923';

  v_prod_sale uuid;
  v_prod_rent uuid;
  v_addr uuid;
  v_rfq_id uuid;
  v_rfq_item_id uuid;
  v_rfq_exp_id uuid;
  v_rfq public.rfq;
  v_ord1 public.orders;
  v_ord2 public.orders;
  v_sunday date;
  v_monday date;
  v_holiday date;

  -- D.1
  v_user_rpc_blocked boolean := false;
  v_anon_commerce_cnt int;
  v_user_direct_order_upd_blocked boolean := false;
  v_upd_rows int := 0;

  -- D.2
  v_quote_missing_price_blocked boolean := false;
  v_quote_v1_total numeric;
  v_quote_v2_ver int;
  v_quote_snap_ok boolean := false;
  v_rfq_accepted boolean := false;
  v_exp_quotes_cnt int;

  -- D.3
  v_bad_rfq_trans_blocked boolean := false;
  v_bad_ship_no_track_blocked boolean := false;
  v_bad_order_back_blocked boolean := false;

  -- D.4
  v_verify_unpaid_blocked boolean := false;
  v_verify_low_amt_blocked boolean := false;
  v_verify_high_no_note_blocked boolean := false;
  v_reupload_after_fail_ok boolean := false;
  v_double_verify_blocked boolean := false;

  -- D.5
  v_cancel_restored_stock boolean := false;
  v_double_cancel_blocked boolean := false;
  v_cancel_after_ship_blocked boolean := false;
  v_refund_paid_ok boolean := false;

  -- D.6
  v_reconcile_diff_cnt int;

  -- D.7
  v_sun_blocked boolean := false;
  v_sun_allowed_ok boolean := false;
  v_holiday_blocked boolean := false;

  -- D.8
  v_pay_instr_owner_ok boolean := false;
  v_pay_instr_other_blocked boolean := false;

  -- D.9
  v_zone_bad_fee_blocked boolean := false;
  v_zone_bad_eta_blocked boolean := false;
  v_zone_dup_blocked boolean := false;

  -- D.10 & D.11
  v_audit_before int;
  v_audit_after int;
  v_mfa_aal1_blocked boolean := false;
  v_e2e_delivered boolean := false;

  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'rls09_user@vcom.local', '{}', '{"full_name":"Customer 9B"}', now(), now()),
    (v_other, 'authenticated', 'authenticated', 'rls09_other@vcom.local', '{}', '{"full_name":"Other 9B"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'rls09_admin@vcom.local', '{}', '{"full_name":"Admin 9B"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_prod_sale FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  SELECT id INTO v_prod_rent FROM public.products WHERE is_active = true AND is_for_rent = true LIMIT 1;

  -- Tambah stok uji melalui stock_movements agar rekonsiliasi tetap sinkron
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  VALUES (v_prod_sale, 'sale', 10, 'test-9b-seed', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 10 WHERE id = v_prod_sale;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_user, 'Kantor', 'Customer 9B', '081200000921', 'Jl. Sudirman 92', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  -- D.1 & D.8: anon tidak bisa baca commerce_settings
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_commerce_cnt FROM public.app_settings WHERE key = 'commerce_settings';
  RESET ROLE;

  -- Setup RFQ pelanggan
  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_user, 'PT Uji 9B', 'Customer 9B', 'c9b@vcom.local', '081200000921', 'Jl. Sudirman 92', 'Jakarta Selatan', 30, 'submitted')
  RETURNING id INTO v_rfq_id;
  INSERT INTO public.rfq_items (rfq_id, product_id, quantity) VALUES (v_rfq_id, v_prod_rent, 2) RETURNING id INTO v_rfq_item_id;

  -- D.1: user biasa diblokir panggil RPC admin
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_set_rfq_status(v_rfq_id, 'cancelled'::public.rfq_status, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_user_rpc_blocked := true;
  END;

  -- Buat 2 pesanan sebagai pelanggan
  v_ord1 := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod_sale, 'qty', 2)), 'ord1-9b');
  v_ord2 := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod_sale, 'qty', 1)), 'ord2-9b');

  BEGIN
    UPDATE public.orders SET status = 'delivered'::public.order_status WHERE id = v_ord1.id;
    GET DIAGNOSTICS v_upd_rows = ROW_COUNT;
    IF v_upd_rows = 0 THEN
      v_user_direct_order_upd_blocked := true;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_user_direct_order_upd_blocked := true;
  END;

  -- D.8: pemilik pesanan pending bisa panggil get_payment_instructions
  v_pay_instr_owner_ok := (public.get_payment_instructions(v_ord1.id) ->> 'order_number') = v_ord1.order_number;
  RESET ROLE;

  -- D.8: user lain ditolak get_payment_instructions
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.get_payment_instructions(v_ord1.id);
  EXCEPTION WHEN OTHERS THEN
    v_pay_instr_other_blocked := true;
  END;
  RESET ROLE;

  -- D.11: admin dengan aal1 ditolak pada SETIAP keluarga RPC 9B saat admin_mfa_required = true
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  DECLARE
    v_aal1_rfq_blocked boolean := false;
    v_aal1_order_blocked boolean := false;
    v_aal1_delivery_blocked boolean := false;
    v_aal1_note_blocked boolean := false;
  BEGIN
    BEGIN
      PERFORM public.admin_quote_rfq(v_rfq_id, jsonb_build_array(jsonb_build_object('rfq_item_id', v_rfq_item_id, 'unit_price_quoted', 100000)));
    EXCEPTION WHEN OTHERS THEN v_aal1_rfq_blocked := true; END;
    BEGIN
      PERFORM public.admin_verify_payment(v_ord1.id, true, v_ord1.total, 'aal1');
    EXCEPTION WHEN OTHERS THEN v_aal1_order_blocked := true; END;
    BEGIN
      PERFORM public.admin_upsert_delivery_zone(jsonb_build_object('city','Jakarta Selatan','district','Uji AAL1','province','DKI Jakarta','base_fee',10000,'eta_days_min',1,'eta_days_max',2));
    EXCEPTION WHEN OTHERS THEN v_aal1_delivery_blocked := true; END;
    BEGIN
      PERFORM public.admin_add_internal_note('rfq', v_rfq_id, 'aal1 note');
    EXCEPTION WHEN OTHERS THEN v_aal1_note_blocked := true; END;
    v_mfa_aal1_blocked := v_aal1_rfq_blocked AND v_aal1_order_blocked AND v_aal1_delivery_blocked AND v_aal1_note_blocked;
  END;
  RESET ROLE;

  -- Sekarang sebagai admin AAL2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_audit_before FROM public.admin_audit_logs;

  -- D.2: item tanpa harga ditolak
  BEGIN
    PERFORM public.admin_quote_rfq(v_rfq_id, '[]'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_quote_missing_price_blocked := true;
  END;

  -- D.2: penawaran v1 (100.000 * 2 * 30 = 6.000.000 - 500.000 diskon = 5.500.000)
  v_rfq := public.admin_quote_rfq(
    v_rfq_id,
    jsonb_build_array(jsonb_build_object('rfq_item_id', v_rfq_item_id, 'unit_price_quoted', 100000)),
    jsonb_build_array(jsonb_build_object('reason', 'Diskon korporat', 'amount', -500000)),
    ((now() AT TIME ZONE 'Asia/Jakarta')::date + 10),
    'Penawaran v1'
  );
  v_quote_v1_total := v_rfq.quoted_total;

  -- Revisi: quoted -> negotiating -> quoted v2
  PERFORM public.admin_set_rfq_status(v_rfq_id, 'negotiating'::public.rfq_status, 'Pelanggan minta revisi');
  v_rfq := public.admin_quote_rfq(
    v_rfq_id,
    jsonb_build_array(jsonb_build_object('rfq_item_id', v_rfq_item_id, 'unit_price_quoted', 95000)),
    '[]'::jsonb,
    ((now() AT TIME ZONE 'Asia/Jakarta')::date + 14),
    'Revisi v2'
  );
  v_quote_v2_ver := v_rfq.quote_version;
  SELECT EXISTS (
    SELECT 1 FROM public.rfq_events WHERE rfq_id = v_rfq_id AND (metadata ->> 'version')::int = 2
  ) INTO v_quote_snap_ok;

  -- D.4: verifikasi sebelum proof_submitted ditolak
  BEGIN
    PERFORM public.admin_verify_payment(v_ord1.id, true, v_ord1.total, 'terlalu cepat');
  EXCEPTION WHEN OTHERS THEN
    v_verify_unpaid_blocked := true;
  END;
  RESET ROLE;

  -- D.2 & D.12: pelanggan menerima penawaran v2 via respond_to_quote (Fase 4)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_rfq := public.respond_to_quote(v_rfq_id, true, 'Setuju v2');
  v_rfq_accepted := (v_rfq.status = 'accepted'::public.rfq_status);

  -- D.4: pelanggan unggah bukti bayar ord1 & ord2
  PERFORM public.submit_payment_proof(v_ord1.id, v_user::text || '/' || v_ord1.id::text || '/bukti1.jpg');
  PERFORM public.submit_payment_proof(v_ord2.id, v_user::text || '/' || v_ord2.id::text || '/bukti2.jpg');
  RESET ROLE;

  -- D.3 & D.4 sebagai admin AAL2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  -- D.3: transisi dari accepted -> quoted ditolak
  BEGIN
    PERFORM public.admin_quote_rfq(v_rfq_id, jsonb_build_array(jsonb_build_object('rfq_item_id', v_rfq_item_id, 'unit_price_quoted', 90000)));
  EXCEPTION WHEN OTHERS THEN
    v_bad_rfq_trans_blocked := true;
  END;

  -- D.4: jumlah < total ditolak, jumlah > total tanpa catatan ditolak
  BEGIN
    PERFORM public.admin_verify_payment(v_ord1.id, true, v_ord1.total - 1000, 'kurang');
  EXCEPTION WHEN OTHERS THEN
    v_verify_low_amt_blocked := true;
  END;
  BEGIN
    PERFORM public.admin_verify_payment(v_ord1.id, true, v_ord1.total + 5000, NULL);
  EXCEPTION WHEN OTHERS THEN
    v_verify_high_no_note_blocked := true;
  END;

  -- D.4: tolak bukti ord1 -> status payment_status = failed
  PERFORM public.admin_verify_payment(v_ord1.id, false, NULL, 'Bukti transfer buram');
  RESET ROLE;

  -- Pelanggan unggah ulang setelah failed
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_ord1 := public.submit_payment_proof(v_ord1.id, v_user::text || '/' || v_ord1.id::text || '/bukti1-reupload.jpg');
  v_reupload_after_fail_ok := (v_ord1.payment_status = 'proof_submitted');
  RESET ROLE;

  -- Admin AAL2 setujui ord1 & ord2; verifikasi kedua pada ord1 ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_ord1 := public.admin_verify_payment(v_ord1.id, true, v_ord1.total, 'Mutasi cocok');
  v_ord2 := public.admin_verify_payment(v_ord2.id, true, v_ord2.total, 'Mutasi cocok');
  BEGIN
    PERFORM public.admin_verify_payment(v_ord1.id, true, v_ord1.total, 'dobel');
  EXCEPTION WHEN OTHERS THEN
    v_double_verify_blocked := true;
  END;

  -- D.7: Jadwal layanan (Minggu ditolak saat [1..6], diterima saat [1..7], hari libur ditolak)
  v_sunday := (now() AT TIME ZONE 'Asia/Jakarta')::date + 1;
  WHILE EXTRACT(ISODOW FROM v_sunday) <> 7 LOOP v_sunday := v_sunday + 1; END LOOP;
  v_monday := v_sunday + 1;
  v_holiday := v_monday + 1;

  BEGIN
    PERFORM public.admin_confirm_delivery(v_ord1.id, v_sunday, 'pagi', 'Uji minggu');
  EXCEPTION WHEN OTHERS THEN
    v_sun_blocked := true;
  END;

  PERFORM public.admin_set_setting(
    'delivery_schedule',
    jsonb_build_object(
      'service_days', jsonb_build_array(1,2,3,4,5,6,7),
      'windows', jsonb_build_array(jsonb_build_object('key','pagi','label','Pagi','start','09:00','end','12:00')),
      'max_advance_days', 30,
      'holidays', jsonb_build_array(to_char(v_holiday, 'YYYY-MM-DD'))
    )
  );
  v_ord1 := public.admin_confirm_delivery(v_ord1.id, v_sunday, 'pagi', 'Minggu aktif');
  v_sun_allowed_ok := (v_ord1.confirmed_delivery_date = v_sunday);

  BEGIN
    PERFORM public.admin_confirm_delivery(v_ord1.id, v_holiday, 'pagi', 'Uji libur');
  EXCEPTION WHEN OTHERS THEN
    v_holiday_blocked := true;
  END;

  -- D.3 & D.12: Shipped tanpa resi (kurir eksternal) ditolak; shipped sah -> delivered; batal setelah shipped ditolak; mundur delivered -> pending ditolak
  BEGIN
    PERFORM public.admin_update_order_status(v_ord1.id, 'shipped'::public.order_status, NULL, 'JNE', NULL);
  EXCEPTION WHEN OTHERS THEN
    v_bad_ship_no_track_blocked := true;
  END;

  v_ord1 := public.admin_update_order_status(v_ord1.id, 'shipped'::public.order_status, 'Dikirim JNE', 'JNE', 'JNE-9B-001');
  BEGIN
    PERFORM public.admin_cancel_order(v_ord1.id, 'telat batal', true);
  EXCEPTION WHEN OTHERS THEN
    v_cancel_after_ship_blocked := true;
  END;

  v_ord1 := public.admin_update_order_status(v_ord1.id, 'delivered'::public.order_status, 'Diterima');
  v_e2e_delivered := (v_ord1.status = 'delivered'::public.order_status);

  BEGIN
    PERFORM public.admin_update_order_status(v_ord1.id, 'pending'::public.order_status, 'mundur');
  EXCEPTION WHEN OTHERS THEN
    v_bad_order_back_blocked := true;
  END;

  -- D.5: Pembatalan ord2 (processing + paid) kembalikan stok, catat stock_movements, cegah dobel batal, lalu mark_refunded
  PERFORM public.admin_cancel_order(v_ord2.id, 'Pembeli minta batal sebelum kirim', true);
  SELECT EXISTS (
    SELECT 1 FROM public.stock_movements WHERE reason = 'admin_cancel:' || v_ord2.order_number AND delta = 1
  ) INTO v_cancel_restored_stock;
  BEGIN
    PERFORM public.admin_cancel_order(v_ord2.id, 'dobel batal', true);
  EXCEPTION WHEN OTHERS THEN
    v_double_cancel_blocked := true;
  END;
  v_ord2 := public.admin_mark_refunded(v_ord2.id, v_ord2.total, 'Transfer refund BCA #9B');
  v_refund_paid_ok := (v_ord2.payment_status = 'refunded');

  -- D.9: Validasi zona
  BEGIN
    PERFORM public.admin_upsert_delivery_zone(jsonb_build_object('city','Jakarta Selatan','district','Uji Neg','province','DKI Jakarta','base_fee',-500,'eta_days_min',1,'eta_days_max',2));
  EXCEPTION WHEN OTHERS THEN
    v_zone_bad_fee_blocked := true;
  END;
  BEGIN
    PERFORM public.admin_upsert_delivery_zone(jsonb_build_object('city','Jakarta Selatan','district','Uji Eta','province','DKI Jakarta','base_fee',10000,'eta_days_min',3,'eta_days_max',1));
  EXCEPTION WHEN OTHERS THEN
    v_zone_bad_eta_blocked := true;
  END;
  BEGIN
    PERFORM public.admin_upsert_delivery_zone(jsonb_build_object('city','Jakarta Selatan','district','Kebayoran Baru','province','DKI Jakarta','base_fee',25000,'eta_days_min',1,'eta_days_max',2));
  EXCEPTION WHEN OTHERS THEN
    v_zone_dup_blocked := true;
  END;

  SELECT count(*) INTO v_audit_after FROM public.admin_audit_logs;
  RESET ROLE;

  -- D.2: Uji expire_stale_quotes()
  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status, quoted_total, quote_valid_until)
  VALUES (v_user, 'PT Expired 9B', 'Customer 9B', 'c9b@vcom.local', '081200000921', 'Jl. Sudirman 92', 'Jakarta Selatan', 30, 'quoted', 1000000, ((now() AT TIME ZONE 'Asia/Jakarta')::date - 1))
  RETURNING id INTO v_rfq_exp_id;
  PERFORM set_config('request.jwt.claims', '', true);
  SELECT public.expire_stale_quotes() INTO v_exp_quotes_cnt;

  -- D.6: Rekonsiliasi stok seluruh produk
  SELECT count(*) INTO v_reconcile_diff_cnt FROM public.reconcile_sale_stock() WHERE diff <> 0;

  v_report := jsonb_build_object(
    'D1_non_admin_blocked_and_commerce_private', CASE WHEN v_user_rpc_blocked AND v_user_direct_order_upd_blocked AND v_anon_commerce_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'D2_rfq_quote_server_total_revision_accept_expire', CASE WHEN v_quote_missing_price_blocked AND v_quote_v1_total = 5500000 AND v_quote_v2_ver = 2 AND v_quote_snap_ok AND v_rfq_accepted AND v_exp_quotes_cnt >= 1 THEN 'PASS' ELSE 'FAIL' END,
    'D3_transition_matrices_enforced', CASE WHEN v_bad_rfq_trans_blocked AND v_bad_ship_no_track_blocked AND v_bad_order_back_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D4_payment_verify_reject_reupload_approve_lock', CASE WHEN v_verify_unpaid_blocked AND v_verify_low_amt_blocked AND v_verify_high_no_note_blocked AND v_reupload_after_fail_ok AND v_double_verify_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D5_admin_cancel_restock_no_double_and_refund', CASE WHEN v_cancel_restored_stock AND v_double_cancel_blocked AND v_cancel_after_ship_blocked AND v_refund_paid_ok THEN 'PASS' ELSE 'FAIL' END,
    'D6_stock_reconciliation_zero_diff', CASE WHEN v_reconcile_diff_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'D7_delivery_schedule_dynamic_days_and_holidays', CASE WHEN v_sun_blocked AND v_sun_allowed_ok AND v_holiday_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D8_payment_instructions_owner_only', CASE WHEN v_pay_instr_owner_ok AND v_pay_instr_other_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D9_delivery_zone_validations', CASE WHEN v_zone_bad_fee_blocked AND v_zone_bad_eta_blocked AND v_zone_dup_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D10_audit_logs_recorded', CASE WHEN v_audit_after > v_audit_before THEN 'PASS' ELSE 'FAIL' END,
    'D11_mfa_aal1_blocked_on_9b_rpc', CASE WHEN v_mfa_aal1_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D12_e2e_order_delivered', CASE WHEN v_e2e_delivered THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
