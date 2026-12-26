-- =============================================================================
-- RLS Test 01: Profiles & Role Escalation Guard (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111101';
  v_ub uuid := '22222222-2222-4222-8222-222222222201';
  v_anon_cnt int;
  v_cross_cnt int;
  v_cross_upd int;
  v_escalate_blocked boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls01_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls01_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_cnt FROM public.profiles;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_cross_cnt FROM public.profiles WHERE id = v_ub;
  UPDATE public.profiles SET full_name = 'Hacked' WHERE id = v_ub;
  GET DIAGNOSTICS v_cross_upd = ROW_COUNT;

  BEGIN
    UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_ua;
  EXCEPTION WHEN OTHERS THEN
    v_escalate_blocked := true;
  END;
  RESET ROLE;

  v_report := jsonb_build_object(
    'anon_reads_zero_profiles', CASE WHEN v_anon_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'user_cannot_read_other_profile', CASE WHEN v_cross_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    'user_cannot_update_other_profile', CASE WHEN v_cross_upd = 0 THEN 'PASS' ELSE 'FAIL' END,
    'role_escalation_blocked', CASE WHEN v_escalate_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
