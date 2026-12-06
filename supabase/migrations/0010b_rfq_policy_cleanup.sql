-- =============================================================================
-- Migration 0010b: Cleanup duplicate permissive UPDATE policy on public.rfq
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

DROP POLICY IF EXISTS rfq_update_admin_only ON public.rfq;
DROP POLICY IF EXISTS rfq_update_own_documents_submitted ON public.rfq;
DROP POLICY IF EXISTS rfq_update_own_submitted_or_admin ON public.rfq;

CREATE POLICY rfq_update_own_submitted_or_admin ON public.rfq
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (
      user_id = (SELECT auth.uid())
      AND status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = (SELECT auth.uid())
      AND status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
      AND quoted_total IS NULL
      AND quote_valid_until IS NULL
    )
  );
