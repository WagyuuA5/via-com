-- =============================================================================
-- RLS Test 03: RFQ Corporate Rental Workflow (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111103';
  v_ub uuid := '22222222-2222-4222-8222-222222222203';
  v_rfq uuid;
  v_anon_cnt int;
  v_b_cnt int;
  v_b_cancel_blocked boolean := false;
  v_status_tamper_blocked boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls03_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls03_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_ua, 'PT RLS Tiga', 'User A', 'a@rls3.id', '081200000031', 'Jl. Sudirman 10', 'Jakarta Selatan', 30, 'submitted')
  RETURNING id INTO v_rfq;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_cnt FROM public.rfq;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_cnt FROM public.rfq WHERE id = v_rfq;
  RESET ROLE;
  BEGIN
    PERFORM public.cancel_rfq(v_rfq, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_b_cancel_blocked := true;
  END;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.rfq SET status = 'accepted'::public.rfq_status WHERE id = v_rfq;
  EXCEPTION WHEN OTHERS THEN
    v_status_tamper_blocked := true;
  END;
  RESET ROLE;

  v_report := jsonb_build_object(
    'anon_reads_zero_rfq', CASE WHEN v_anon_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'other_user_reads_zero_rfq', CASE WHEN v_b_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'other_user_cancel_blocked', CASE WHEN v_b_cancel_blocked THEN 'PASS' ELSE 'FAIL' END,
    'direct_status_tamper_blocked', CASE WHEN v_status_tamper_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
