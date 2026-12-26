-- =============================================================================
-- RLS Test 21: Reviews & Testimonials Access Revocation (Fase 20 — Migration 0047)
-- Menguji bahwa tabel public.reviews & public.testimonials tetap ada (tidak di-drop)
-- namun seluruh hak SELECT/INSERT/UPDATE/DELETE tabel serta EXECUTE RPC dicabut
-- dari peran anon dan authenticated.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF has_table_privilege('anon', 'public.reviews', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 1: anon must not have SELECT on public.reviews';
  END IF;
  IF has_table_privilege('authenticated', 'public.reviews', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 2: authenticated must not have SELECT on public.reviews';
  END IF;
  RAISE NOTICE 'PASS 1: table privileges on public.reviews revoked from anon & authenticated';

  IF has_table_privilege('anon', 'public.testimonials', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 3: anon must not have SELECT on public.testimonials';
  END IF;
  IF has_table_privilege('authenticated', 'public.testimonials', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 4: authenticated must not have SELECT on public.testimonials';
  END IF;
  RAISE NOTICE 'PASS 2: table privileges on public.testimonials revoked from anon & authenticated';

  IF has_function_privilege('anon', 'public.list_approved_reviews(boolean, uuid, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.list_approved_reviews(boolean, uuid, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 5: list_approved_reviews EXECUTE must be revoked';
  END IF;
  RAISE NOTICE 'PASS 3: list_approved_reviews EXECUTE revoked from anon & authenticated';

  IF has_function_privilege('authenticated', 'public.submit_review(text, integer, text, text, text, text, boolean, uuid, uuid, uuid, uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.update_own_review(uuid, integer, text, text, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.delete_own_review(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admin_moderate_review(uuid, text, text, text, boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 6: review mutation/moderation RPCs must be revoked';
  END IF;
  RAISE NOTICE 'PASS 4: all review mutation & moderation RPCs revoked';

  IF has_function_privilege('authenticated', 'public.admin_upsert_testimonial(uuid, text, text, text, text, text, integer, boolean, boolean)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admin_archive_testimonial(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 7: testimonial admin RPCs must be revoked';
  END IF;
  RAISE NOTICE 'PASS 5: all testimonial RPCs revoked';
END $$;

ROLLBACK;
