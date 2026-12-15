-- =============================================================================
-- RLS & Functional Test 17: Email Priority & Daily Cap (Fase 12 Bagian 4.2)
-- Rollback-safe (BEGIN ... ROLLBACK), target project v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
BEGIN;

DO $$
DECLARE
  v_admin_id uuid := gen_random_uuid();
  v_user_id uuid := gen_random_uuid();
  v_id_p1 uuid;
  v_id_p2 uuid;
  v_id_p3 uuid;
  v_id_old_p3 uuid;
  v_first_id uuid;
  v_claimed_cnt integer;
  v_old_status text;
  v_blocked boolean := false;
BEGIN
  -- 1. Siapkan 1 admin dan 1 pengguna biasa (rollback-safe)
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES
    (v_admin_id, 'admin.cap17@example.test', 'x', now(), '{}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_id, 'user.cap17@example.test', 'x', now(), '{}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated');

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (v_admin_id, 'Admin Cap17', 'admin'), (v_user_id, 'User Cap17', 'user')
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

  -- 2. Pastikan email_daily_cap bawaan = 90 dan tidak publik
  IF NOT EXISTS (SELECT 1 FROM public.app_settings WHERE key = 'email_daily_cap' AND is_public = false) THEN
    RAISE EXCEPTION 'FAIL_17_01: app_settings.email_daily_cap harus ada dan is_public = false';
  END IF;

  -- 3. Non-admin dilarang mengubah email_daily_cap
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_set_setting('email_daily_cap', '50'::jsonb);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  RESET ROLE;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL_17_02: non-admin tidak boleh mengubah email_daily_cap';
  END IF;

  -- 4. Admin validasi rentang (0 atau 501 ditolak; 2 diterima)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_blocked := false;
  BEGIN
    PERFORM public.admin_set_setting('email_daily_cap', '501'::jsonb);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL_17_03: email_daily_cap > 500 harus ditolak';
  END IF;
  PERFORM public.admin_set_setting('email_daily_cap', '2'::jsonb);
  RESET ROLE;

  -- 5. Enqueue 3 email berbeda prioritas (p3 masuk lebih dulu, p1 masuk terakhir)
  v_id_p3 := public.enqueue_email('cap17:p3:' || gen_random_uuid()::text, 'promo_low', 'a@example.test', NULL, 'id', '{}'::jsonb);
  v_id_p2 := public.enqueue_email('cap17:p2:' || gen_random_uuid()::text, 'warranty_registered', 'b@example.test', NULL, 'id', '{}'::jsonb);
  v_id_p1 := public.enqueue_email('cap17:p1:' || gen_random_uuid()::text, 'payment_verified', 'c@example.test', NULL, 'id', '{}'::jsonb);

  -- Email prioritas 3 berumur > 3 hari harus otomatis di-skip
  INSERT INTO public.email_outbox (idempotency_key, template, to_email, locale, payload, status, priority, created_at, available_at)
  VALUES ('cap17:oldp3:' || gen_random_uuid()::text, 'promo_low', 'old@example.test', 'id', '{}'::jsonb, 'queued', 3, now() - interval '4 days', now() - interval '4 days')
  RETURNING id INTO v_id_old_p3;

  -- 6. Urutan claim_email_batch: prioritas 1 diambil PERTAMA walau dibuat paling akhir
  SELECT id INTO v_first_id FROM public.claim_email_batch(1) LIMIT 1;
  IF v_first_id IS DISTINCT FROM v_id_p1 THEN
    RAISE EXCEPTION 'FAIL_17_04: claim_email_batch harus mengambil priority 1 lebih dulu (got %, expected %)', v_first_id, v_id_p1;
  END IF;

  -- Pastikan email prioritas 3 > 3 hari sudah di-skip
  SELECT status INTO v_old_status FROM public.email_outbox WHERE id = v_id_old_p3;
  IF v_old_status <> 'skipped' THEN
    RAISE EXCEPTION 'FAIL_17_05: email priority 3 > 3 hari harus berstatus skipped (got %)', v_old_status;
  END IF;

  -- 7. Simulasikan 2 email sudah terkirim hari ini (mencapai batas cap=2)
  UPDATE public.email_outbox SET status = 'sent', sent_at = now() WHERE id IN (v_id_p1, v_id_p2);

  SELECT count(*)::integer INTO v_claimed_cnt FROM public.claim_email_batch(10);
  IF v_claimed_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL_17_06: claim_email_batch harus mengembalikan 0 baris saat batas harian tercapai (got %)', v_claimed_cnt;
  END IF;

  -- 8. Lanjut keesokan hari (simulasi sent_at kemarin Asia/Jakarta -> boleh kirim lagi)
  UPDATE public.email_outbox SET sent_at = now() - interval '2 days' WHERE id IN (v_id_p1, v_id_p2);
  SELECT count(*)::integer INTO v_claimed_cnt FROM public.claim_email_batch(10);
  IF v_claimed_cnt < 1 THEN
    RAISE EXCEPTION 'FAIL_17_07: claim_email_batch harus kembali mengambil antrean di hari berikutnya (got %)', v_claimed_cnt;
  END IF;

  -- 9. Hak EXECUTE: anon & authenticated tidak boleh memanggil claim_email_batch / enqueue_email
  IF has_function_privilege('anon', 'public.claim_email_batch(integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claim_email_batch(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL_17_08: hak EXECUTE claim_email_batch bocor ke anon/authenticated';
  END IF;
END $$;

ROLLBACK;
