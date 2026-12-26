-- =============================================================================
-- Migration 0019b: Pisahkan policy tulis admin pada app_settings agar tidak
-- memicu multiple_permissive_policies untuk SELECT authenticated
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

DROP POLICY IF EXISTS app_settings_write_admin_only ON public.app_settings;

CREATE POLICY app_settings_insert_admin_only ON public.app_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY app_settings_update_admin_only ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY app_settings_delete_admin_only ON public.app_settings
  FOR DELETE TO authenticated
  USING (public.is_admin());
