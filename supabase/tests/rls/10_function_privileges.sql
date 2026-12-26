-- =============================================================================
-- RLS & Security Test 10: Function EXECUTE Privileges Audit (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_pub_leaks text[];
  v_anon_leaks text[];
  v_internal_leaks text[];
  v_trigger_leaks text[];
  v_admin_anon_leaks text[];
  v_reconcile_user_blocked boolean := false;
  v_uid uuid := '11111111-1111-4111-8111-111111111110';
  v_report jsonb;
BEGIN
  -- 1. Tidak ada fungsi public yang boleh dieksekusi oleh PUBLIC
  SELECT COALESCE(array_agg(p.proname ORDER BY p.proname), ARRAY[]::text[])
  INTO v_pub_leaks
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND has_function_privilege('public', p.oid, 'EXECUTE');

  -- 2. Hanya fungsi publik terancang (check_warranty_by_serial(text,text), submit_contact_message, peek_admin_invitation) yang boleh oleh anon
  SELECT COALESCE(array_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' ORDER BY p.proname), ARRAY[]::text[])
  INTO v_anon_leaks
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND has_function_privilege('anon', p.oid, 'EXECUTE')
    AND NOT (
      (p.proname = 'check_warranty_by_serial' AND pg_get_function_identity_arguments(p.oid) = 'p_serial text, p_client_hash text')
      OR p.proname = 'submit_contact_message'
      OR (p.proname = 'peek_admin_invitation' AND pg_get_function_identity_arguments(p.oid) = 'p_token text, p_client_hash text')
    );

  -- 3. Tidak ada trigger function yang boleh dieksekusi oleh anon atau authenticated
  SELECT COALESCE(array_agg(p.proname ORDER BY p.proname), ARRAY[]::text[])
  INTO v_trigger_leaks
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prorettype = 'trigger'::regtype
    AND (
      has_function_privilege('anon', p.oid, 'EXECUTE')
      OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
    );

  -- 4. Fungsi internal/cron tidak boleh dieksekusi oleh anon atau authenticated
  SELECT COALESCE(array_agg(p.proname ORDER BY p.proname), ARRAY[]::text[])
  INTO v_internal_leaks
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'expire_stale_orders',
      'expire_stale_quotes',
      'log_admin_action',
      'cleanup_old_warranty_lookups',
      'generate_order_number',
      'generate_ticket_number',
      'enqueue_email',
      'enqueue_user_email',
      'enqueue_staff_emails',
      'claim_email_batch',
      'mark_email_sent',
      'mark_email_failed'
    )
    AND (
      has_function_privilege('anon', p.oid, 'EXECUTE')
      OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
    );

  -- 5. Semua fungsi admin_* tidak boleh oleh anon atau PUBLIC
  SELECT COALESCE(array_agg(p.proname ORDER BY p.proname), ARRAY[]::text[])
  INTO v_admin_anon_leaks
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname LIKE 'admin_%'
    AND (
      has_function_privilege('public', p.oid, 'EXECUTE')
      OR has_function_privilege('anon', p.oid, 'EXECUTE')
    );

  -- 6. reconcile_sale_stock() menolak user biasa (authenticated non-admin)
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (v_uid, 'authenticated', 'authenticated', 'rls10_user@vcom.local', '{}', '{"full_name":"User 10"}', now(), now());
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.reconcile_sale_stock();
  EXCEPTION WHEN OTHERS THEN
    v_reconcile_user_blocked := true;
  END;
  RESET ROLE;

  v_report := jsonb_build_object(
    'no_public_execute_grants', CASE WHEN cardinality(v_pub_leaks) = 0 THEN 'PASS' ELSE 'FAIL:' || array_to_string(v_pub_leaks, ',') END,
    'anon_execute_whitelist_only', CASE WHEN cardinality(v_anon_leaks) = 0 THEN 'PASS' ELSE 'FAIL:' || array_to_string(v_anon_leaks, ',') END,
    'trigger_functions_not_client_executable', CASE WHEN cardinality(v_trigger_leaks) = 0 THEN 'PASS' ELSE 'FAIL:' || array_to_string(v_trigger_leaks, ',') END,
    'internal_functions_not_client_executable', CASE WHEN cardinality(v_internal_leaks) = 0 THEN 'PASS' ELSE 'FAIL:' || array_to_string(v_internal_leaks, ',') END,
    'admin_rpcs_not_public_or_anon', CASE WHEN cardinality(v_admin_anon_leaks) = 0 THEN 'PASS' ELSE 'FAIL:' || array_to_string(v_admin_anon_leaks, ',') END,
    'reconcile_sale_stock_blocks_non_admin', CASE WHEN v_reconcile_user_blocked THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
