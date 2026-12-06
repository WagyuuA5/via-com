-- =============================================================================
-- RLS Test 07: Blog Posts, Contact Messages, Privacy & Role Escalation (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111107';
  v_ub uuid := '22222222-2222-4222-8222-222222222207';
  v_anon_draft int;
  v_anon_future int;
  v_anon_contacts int;
  v_anon_privacy int;
  v_contact_6th_limited boolean;
  v_b_privacy_cnt int;
  v_privacy_dup_blocked boolean := false;
  v_privacy_4th_blocked boolean := false;
  v_other_profile_upd_zero boolean := false;
  v_rows int := 0;
  v_role_escalation_blocked boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls07_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls07_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.posts (locale, slug, title, excerpt, content_md, status)
  VALUES ('id', 'draft-uji-rls07', 'Judul Draft Rahasia', 'Ringkasan draft rahasia yang tidak boleh terlihat.', 'Isi artikel draft rahasia minimal 20 karakter.', 'draft');

  INSERT INTO public.posts (locale, slug, title, excerpt, content_md, status, published_at)
  VALUES ('id', 'future-uji-rls07', 'Judul Terjadwal Masa Depan', 'Ringkasan terjadwal.', 'Isi artikel terjadwal minimal 20 karakter.', 'published', now() + interval '2 days');

  -- Privacy request & batas duplikat open + batas 3 per 24 jam
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  PERFORM public.create_privacy_request('export', 'Uji rls 07 #1');
  BEGIN
    PERFORM public.create_privacy_request('export', 'Duplikat open');
  EXCEPTION WHEN OTHERS THEN
    v_privacy_dup_blocked := true;
  END;

  UPDATE public.privacy_requests SET status = 'done' WHERE user_id = v_ua;
  PERFORM public.create_privacy_request('export', 'Uji rls 07 #2');
  UPDATE public.privacy_requests SET status = 'done' WHERE user_id = v_ua;
  PERFORM public.create_privacy_request('export', 'Uji rls 07 #3');
  UPDATE public.privacy_requests SET status = 'done' WHERE user_id = v_ua;
  BEGIN
    PERFORM public.create_privacy_request('export', 'Uji rls 07 #4 ditolak');
  EXCEPTION WHEN OTHERS THEN
    v_privacy_4th_blocked := true;
  END;

  -- Eskalasi role & UPDATE profil orang lain (0 baris) ditolak
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_ua;
  EXCEPTION WHEN OTHERS THEN
    v_role_escalation_blocked := true;
  END;
  UPDATE public.profiles SET full_name = 'Hacked B' WHERE id = v_ub;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_other_profile_upd_zero := (v_rows = 0);
  RESET ROLE;

  -- Isolasi privacy_requests antar user
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_privacy_cnt FROM public.privacy_requests WHERE user_id = v_ua;
  RESET ROLE;

  -- Anon checks + batas laju pesan kontak
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_draft FROM public.posts WHERE slug = 'draft-uji-rls07';
  SELECT count(*) INTO v_anon_future FROM public.posts WHERE slug = 'future-uji-rls07';
  SELECT count(*) INTO v_anon_contacts FROM public.contact_messages;
  SELECT count(*) INTO v_anon_privacy FROM public.privacy_requests;
  FOR i IN 1..5 LOOP
    PERFORM public.submit_contact_message('Tester', 't@rls07.id', NULL, NULL, 'Subjek', 'Isi pesan pengujian minimal 10 karakter.', 'id', 'rls07_hash');
  END LOOP;
  v_contact_6th_limited := (public.submit_contact_message('Tester', 't@rls07.id', NULL, NULL, 'Subjek', 'Isi pesan keenam dalam 1 jam.', 'id', 'rls07_hash') ->> 'rate_limited')::boolean;
  RESET ROLE;

  v_report := jsonb_build_object(
    '01_anon_blocked_from_draft_posts', CASE WHEN v_anon_draft = 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_anon_blocked_from_future_posts', CASE WHEN v_anon_future = 0 THEN 'PASS' ELSE 'FAIL' END,
    '03_anon_blocked_from_contacts', CASE WHEN v_anon_contacts = 0 THEN 'PASS' ELSE 'FAIL' END,
    '04_anon_blocked_from_privacy', CASE WHEN v_anon_privacy = 0 THEN 'PASS' ELSE 'FAIL' END,
    '05_contact_rate_limit_5_per_hour', CASE WHEN v_contact_6th_limited THEN 'PASS' ELSE 'FAIL' END,
    '06_cross_user_privacy_request_blocked', CASE WHEN v_b_privacy_cnt = 0 THEN 'PASS' ELSE 'FAIL' END,
    '07_duplicate_open_privacy_request_blocked', CASE WHEN v_privacy_dup_blocked THEN 'PASS' ELSE 'FAIL' END,
    '08_privacy_4th_in_24h_blocked', CASE WHEN v_privacy_4th_blocked THEN 'PASS' ELSE 'FAIL' END,
    '09_update_other_profile_zero_rows', CASE WHEN v_other_profile_upd_zero THEN 'PASS' ELSE 'FAIL' END,
    '10_role_escalation_blocked', CASE WHEN v_role_escalation_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
