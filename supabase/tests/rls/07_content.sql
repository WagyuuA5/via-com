-- =============================================================================
-- RLS Test 07: Blog Posts, Contact Messages & Privacy Requests (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111107';
  v_ub uuid := '22222222-2222-4222-8222-222222222207';
  v_anon_draft int;
  v_anon_contacts int;
  v_anon_privacy int;
  v_contact_6th_limited boolean;
  v_b_privacy_cnt int;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'rls07_a@vcom.local', '{}', '{"full_name":"User A"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'rls07_b@vcom.local', '{}', '{"full_name":"User B"}', now(), now());

  INSERT INTO public.posts (locale, slug, title, excerpt, content_md, status)
  VALUES ('id', 'draft-uji-rls07', 'Judul Draft Rahasia', 'Ringkasan draft rahasia yang tidak boleh terlihat.', 'Isi artikel draft rahasia minimal 20 karakter.', 'draft');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  PERFORM public.create_privacy_request('export', 'Uji rls 07');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ub::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_b_privacy_cnt FROM public.privacy_requests WHERE user_id = v_ua;
  RESET ROLE;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_anon_draft FROM public.posts WHERE slug = 'draft-uji-rls07';
  SELECT count(*) INTO v_anon_contacts FROM public.contact_messages;
  SELECT count(*) INTO v_anon_privacy FROM public.privacy_requests;
  FOR i IN 1..5 LOOP
    PERFORM public.submit_contact_message('Tester', 't@rls07.id', NULL, NULL, 'Subjek', 'Isi pesan pengujian minimal 10 karakter.', 'id', 'rls07_hash');
  END LOOP;
  v_contact_6th_limited := (public.submit_contact_message('Tester', 't@rls07.id', NULL, NULL, 'Subjek', 'Isi pesan keenam dalam 1 jam.', 'id', 'rls07_hash') ->> 'rate_limited')::boolean;
  RESET ROLE;

  v_report := jsonb_build_object(
    'anon_blocked_from_draft_posts', CASE WHEN v_anon_draft = 0 THEN 'PASS' ELSE 'FAIL' END,
    'anon_blocked_from_contacts_and_privacy', CASE WHEN v_anon_contacts = 0 AND v_anon_privacy = 0 THEN 'PASS' ELSE 'FAIL' END,
    'contact_rate_limit_works', CASE WHEN v_contact_6th_limited THEN 'PASS' ELSE 'FAIL' END,
    'cross_user_privacy_request_blocked', CASE WHEN v_b_privacy_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
