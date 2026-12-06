-- =============================================================================
-- Static Analysis Test 14: plpgsql_check on ALL public PL/pgSQL functions (10C)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- Memeriksa fungsi biasa maupun fungsi trigger (melalui pg_trigger) di schema public.
-- =============================================================================
DO $$
DECLARE
  v_rec record;
  v_issue record;
  v_regular_checked int := 0;
  v_trigger_checked int := 0;
  v_error_count int := 0;
  v_warning_count int := 0;
  v_errors jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_report jsonb;
BEGIN
  -- 1. Semua fungsi PL/pgSQL non-trigger di schema public
  FOR v_rec IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_language l ON l.oid = p.prolang
    WHERE n.nspname = 'public'
      AND l.lanname = 'plpgsql'
      AND p.prorettype <> 'trigger'::regtype
    ORDER BY p.proname, p.oid
  LOOP
    v_regular_checked := v_regular_checked + 1;
    FOR v_issue IN
      SELECT level, lineno, message, sqlstate
      FROM extensions.plpgsql_check_function_tb(v_rec.oid, fatal_errors := false)
    LOOP
      IF v_issue.level = 'error' THEN
        v_error_count := v_error_count + 1;
        v_errors := v_errors || jsonb_build_object(
          'function', v_rec.proname || '(' || v_rec.args || ')',
          'lineno', v_issue.lineno,
          'sqlstate', v_issue.sqlstate,
          'message', v_issue.message
        );
      ELSE
        v_warning_count := v_warning_count + 1;
        v_warnings := v_warnings || jsonb_build_object(
          'function', v_rec.proname || '(' || v_rec.args || ')',
          'lineno', v_issue.lineno,
          'message', v_issue.message
        );
      END IF;
    END LOOP;
  END LOOP;

  -- 2. Semua fungsi trigger PL/pgSQL di schema public (dipasangkan dengan relid dari pg_trigger)
  FOR v_rec IN
    SELECT DISTINCT p.oid, p.proname, t.tgrelid, t.tgrelid::regclass::text AS table_name
    FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_language l ON l.oid = p.prolang
    WHERE n.nspname = 'public'
      AND l.lanname = 'plpgsql'
      AND NOT t.tgisinternal
    ORDER BY p.proname, table_name
  LOOP
    v_trigger_checked := v_trigger_checked + 1;
    FOR v_issue IN
      SELECT level, lineno, message, sqlstate
      FROM extensions.plpgsql_check_function_tb(v_rec.oid, v_rec.tgrelid, fatal_errors := false)
    LOOP
      IF v_issue.level = 'error' THEN
        v_error_count := v_error_count + 1;
        v_errors := v_errors || jsonb_build_object(
          'function', v_rec.proname || ' ON ' || v_rec.table_name,
          'lineno', v_issue.lineno,
          'sqlstate', v_issue.sqlstate,
          'message', v_issue.message
        );
      ELSE
        v_warning_count := v_warning_count + 1;
        v_warnings := v_warnings || jsonb_build_object(
          'function', v_rec.proname || ' ON ' || v_rec.table_name,
          'lineno', v_issue.lineno,
          'message', v_issue.message
        );
      END IF;
    END LOOP;
  END LOOP;

  v_report := jsonb_build_object(
    '01_regular_functions_scanned', CASE WHEN v_regular_checked > 0 THEN 'PASS' ELSE 'FAIL' END,
    '02_trigger_bindings_scanned', CASE WHEN v_trigger_checked > 0 THEN 'PASS' ELSE 'FAIL' END,
    '03_zero_plpgsql_errors', CASE WHEN v_error_count = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  IF v_error_count > 0 THEN
    RAISE EXCEPTION 'RLS_TEST_RESULT:% | ERRORS:%', v_report::text, v_errors::text;
  END IF;

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
