-- =============================================================================
-- Migration 0034d: Pisahkan policy SELECT anon vs authenticated agar anon tidak memanggil is_admin()
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

ALTER POLICY site_content_blocks_select ON public.site_content_blocks TO authenticated;

CREATE POLICY site_content_blocks_select_anon
  ON public.site_content_blocks
  FOR SELECT
  TO anon
  USING (
    key = 'home_hero'
    OR (
      key = 'announcement_bar'
      AND COALESCE((value ->> 'enabled')::boolean, false) = true
      AND (NULLIF(value ->> 'starts_at', '') IS NULL OR (value ->> 'starts_at')::timestamptz <= now())
      AND (NULLIF(value ->> 'ends_at', '') IS NULL OR (value ->> 'ends_at')::timestamptz >= now())
    )
  );

ALTER POLICY faqs_select ON public.faqs TO authenticated
  USING ((is_active = true AND archived_at IS NULL) OR public.is_admin());

CREATE POLICY faqs_select_anon
  ON public.faqs
  FOR SELECT
  TO anon
  USING (is_active = true AND archived_at IS NULL);

ALTER POLICY client_logos_select ON public.client_logos TO authenticated
  USING ((is_active = true AND archived_at IS NULL) OR public.is_admin());

CREATE POLICY client_logos_select_anon
  ON public.client_logos
  FOR SELECT
  TO anon
  USING (is_active = true AND archived_at IS NULL);

ALTER POLICY testimonials_select ON public.testimonials TO authenticated
  USING ((is_active = true AND consent_confirmed = true AND archived_at IS NULL) OR public.is_admin());

CREATE POLICY testimonials_select_anon
  ON public.testimonials
  FOR SELECT
  TO anon
  USING (is_active = true AND consent_confirmed = true AND archived_at IS NULL);
