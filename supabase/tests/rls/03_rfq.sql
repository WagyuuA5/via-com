-- =============================================================================
-- RLS Test 03: RFQ Corporate Rental Workflow — Deep Regression (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111103';
  v_ub uuid := '22222222-2222-4222-8222-222222222203';
  v_rfq uuid;
  v_rfq_exp uuid;
  v_anon_cnt int;
  v_b_cnt int;
  v_b_cancel_blocked boolean := false;
  v_status_tamper_blocked boolean := false;
  v_total_tamper_blocked boolean := false;
  v_owner_tamper_blocked boolean := false;
  v_expired_accept_blocked boolean := false;
  v_accepted_cancel_blocked boolean := false;
  v_rate_limit_6th_blocked boolean := false;
  v_e2e_accepted boolean := false;
  v_events_cnt int;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls03_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls03_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  -- User A buat 1 RFQ
  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_ua, 'PT RLS Tiga', 'User A', 'a@rls3.id', '081200000031', 'Jl. Sudirman 10', 'Jakarta Selatan', 30, 'submitted')
  RETURNING id INTO v_rfq;

  -- Anon reads 0
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_cnt FROM public.rfq;
  RESET ROLE;

  -- User B isolated & blocked from cancel
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_cnt FROM public.rfq WHERE id = v_rfq;
  RESET ROLE;
  BEGIN
    PERFORM public.cancel_rfq(v_rfq, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_b_cancel_blocked := true;
  END;

  -- User A tamper status, quoted_total, user_id ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.rfq SET status = 'accepted'::public.rfq_status WHERE id = v_rfq;
  EXCEPTION WHEN OTHERS THEN
    v_status_tamper_blocked := true;
  END;
  BEGIN
    UPDATE public.rfq SET quoted_total = 1 WHERE id = v_rfq;
  EXCEPTION WHEN OTHERS THEN
    v_total_tamper_blocked := true;
  END;
  BEGIN
    UPDATE public.rfq SET user_id = v_ub WHERE id = v_rfq;
  EXCEPTION WHEN OTHERS THEN
    v_owner_tamper_blocked := true;
  END;
  RESET ROLE;

  -- Penawaran kedaluwarsa ditolak saat respond_to_quote
  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status, quoted_total, quote_valid_until)
  VALUES (v_ua, 'PT Expired', 'User A', 'a@rls3.id', '081200000031', 'Jl. Sudirman 11', 'Jakarta Selatan', 30, 'quoted', 1000000, ((now() AT TIME ZONE 'Asia/Jakarta')::date - 1))
  RETURNING id INTO v_rfq_exp;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.respond_to_quote(v_rfq_exp, true, 'telat');
  EXCEPTION WHEN OTHERS THEN
    v_expired_accept_blocked := true;
  END;
  RESET ROLE;

  -- E2E: submitted -> quoted -> accepted dengan rfq_events, lalu cancel dari accepted ditolak
  UPDATE public.rfq
  SET status = 'quoted'::public.rfq_status, quoted_total = 5000000, quote_valid_until = ((now() AT TIME ZONE 'Asia/Jakarta')::date + 7)
  WHERE id = v_rfq;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.respond_to_quote(v_rfq, true, 'Setuju penawaran');
  SELECT (status = 'accepted'::public.rfq_status) INTO v_e2e_accepted FROM public.rfq WHERE id = v_rfq;
  SELECT count(*) INTO v_events_cnt FROM public.rfq_events WHERE rfq_id = v_rfq;

  BEGIN
    PERFORM public.cancel_rfq(v_rfq, 'batal setelah accepted');
  EXCEPTION WHEN OTHERS THEN
    v_accepted_cancel_blocked := true;
  END;
  RESET ROLE;

  -- Batas 5 RFQ per 24 jam (sudah ada 2 milik User A, tambah 3 lagi = 5, yang ke-6 ditolak)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  FOR i IN 1..3 LOOP
    INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days)
    VALUES (v_ua, 'PT Limit ' || i, 'User A', 'a@rls3.id', '081200000031', 'Jl. Limit', 'Jakarta Selatan', 14);
  END LOOP;
  BEGIN
    INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days)
    VALUES (v_ua, 'PT Limit 6', 'User A', 'a@rls3.id', '081200000031', 'Jl. Limit', 'Jakarta Selatan', 14);
  EXCEPTION WHEN OTHERS THEN
    v_rate_limit_6th_blocked := true;
  END;
  RESET ROLE;

  v_report := jsonb_build_object(
    '01_anon_reads_zero_rfq', CASE WHEN v_anon_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_other_user_reads_zero_rfq', CASE WHEN v_b_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    '03_other_user_cancel_blocked', CASE WHEN v_b_cancel_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_direct_status_tamper_blocked', CASE WHEN v_status_tamper_blocked THEN 'PASS' ELSE 'FAIL' END,
    '05_direct_quoted_total_tamper_blocked', CASE WHEN v_total_tamper_blocked THEN 'PASS' ELSE 'FAIL' END,
    '06_direct_owner_tamper_blocked', CASE WHEN v_owner_tamper_blocked THEN 'PASS' ELSE 'FAIL' END,
    '07_expired_quote_accept_blocked', CASE WHEN v_expired_accept_blocked THEN 'PASS' ELSE 'FAIL' END,
    '08_e2e_submitted_quoted_accepted_with_events', CASE WHEN v_e2e_accepted AND v_events_cnt >= 3 THEN 'PASS' ELSE 'FAIL' END,
    '09_cancel_from_accepted_blocked', CASE WHEN v_accepted_cancel_blocked THEN 'PASS' ELSE 'FAIL' END,
    '10_rate_limit_5_rfq_per_24h', CASE WHEN v_rate_limit_6th_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
