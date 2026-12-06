-- =============================================================================
-- RLS Test 06: Service Tickets & Warranties (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111106';
  v_ub uuid := '22222222-2222-4222-8222-222222222206';
  v_tk public.service_tickets;
  v_anon_tk int;
  v_anon_wr int;
  v_direct_ins_blocked boolean := false;
  v_b_note_blocked boolean := false;
  v_rate_limited boolean;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls06_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls06_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_tk := public.create_service_ticket('service', 'Laptop', 'Lenovo', NULL, NULL, 'layar', 'Layar berkedip parah pada pengujian regresi RLS 06.', 'User A', '081200000061');

  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.service_tickets (user_id, device_type, brand, issue_description)
    VALUES (v_ua, 'Laptop', 'HP', 'Insert langsung tanpa RPC harus ditolak.');
  EXCEPTION WHEN OTHERS THEN
    v_direct_ins_blocked := true;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.add_ticket_note(v_tk.id, 'hack note');
  EXCEPTION WHEN OTHERS THEN
    v_b_note_blocked := true;
  END;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_tk FROM public.service_tickets;
  SELECT count(*) INTO v_anon_wr FROM public.warranties;
  FOR i IN 1..10 LOOP
    PERFORM public.check_warranty_by_serial('DEMO-SN-1001', 'rls06_hash_limit');
  END LOOP;
  v_rate_limited := (public.check_warranty_by_serial('DEMO-SN-1001', 'rls06_hash_limit') ->> 'rate_limited')::boolean;
  RESET ROLE;

  v_report := jsonb_build_object(
    'anon_reads_zero_tickets_and_warranties', CASE WHEN v_anon_tk = 0 AND v_anon_wr = 0 THEN 'PASS' ELSE 'FAIL' END,
    'direct_ticket_insert_blocked', CASE WHEN v_direct_ins_blocked THEN 'PASS' ELSE 'FAIL' END,
    'cross_user_ticket_note_blocked', CASE WHEN v_b_note_blocked THEN 'PASS' ELSE 'FAIL' END,
    'warranty_lookup_rate_limit_works', CASE WHEN v_rate_limited THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
