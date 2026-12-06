-- =============================================================================
-- Migration 0017: Admin Foundation (MFA-aware is_admin(), Audit Log, Base Settings)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tabel app_settings dasar (dibutuhkan oleh is_admin() untuk membaca admin_mfa_required)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  description text,
  updated_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.app_settings IS 'Pengaturan situs dan keamanan admin. Kunci rahasia TIDAK boleh disimpan di sini.';

CREATE INDEX IF NOT EXISTS idx_app_settings_updated_by ON public.app_settings (updated_by);

INSERT INTO public.app_settings (key, value, is_public, description)
VALUES
  ('admin_mfa_required', 'false'::jsonb, false, 'Wajibkan sesi AAL2 (TOTP MFA) untuk seluruh akses admin. Di produksi wajib true.'),
  ('low_stock_threshold', '3'::jsonb, false, 'Ambang batas stok rendah untuk peringatan di dashboard admin.')
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_select_public_anon') THEN
    CREATE POLICY app_settings_select_public_anon ON public.app_settings
      FOR SELECT TO anon
      USING (is_public = true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_select_public_or_admin') THEN
    CREATE POLICY app_settings_select_public_or_admin ON public.app_settings
      FOR SELECT TO authenticated
      USING (is_public = true OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_write_admin_only') THEN
    CREATE POLICY app_settings_write_admin_only ON public.app_settings
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END
$$;

-- 2. Perbarui is_admin(): role = 'admin' DAN (admin_mfa_required = false ATAU JWT aal = 'aal2')
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = (SELECT auth.uid())
        AND role = 'admin'::public.user_role
    )
    AND (
      COALESCE(
        (SELECT (value #>> '{}')::boolean FROM public.app_settings WHERE key = 'admin_mfa_required'),
        false
      ) = false
      OR COALESCE((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'
    );
$$;

-- 3. Tabel admin_audit_logs (append-only, tanpa UPDATE/DELETE untuk siapa pun)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 80),
  entity_type text NOT NULL CHECK (char_length(trim(entity_type)) BETWEEN 2 AND 60),
  entity_id text,
  summary text NOT NULL CHECK (char_length(trim(summary)) BETWEEN 2 AND 300),
  before jsonb,
  after jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.admin_audit_logs IS 'Log audit aksi admin (append-only). Tidak boleh diubah atau dihapus.';

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor ON public.admin_audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_entity ON public.admin_audit_logs (entity_type, entity_id);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'admin_audit_logs' AND policyname = 'admin_audit_logs_select_admin_only') THEN
    CREATE POLICY admin_audit_logs_select_admin_only ON public.admin_audit_logs
      FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Forbidden: admin_audit_logs bersifat append-only dan tidak dapat diubah atau dihapus'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_audit_log_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_audit_log_mutation') THEN
    CREATE TRIGGER trg_prevent_audit_log_mutation
      BEFORE UPDATE OR DELETE ON public.admin_audit_logs
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_audit_log_mutation();
  END IF;
END
$$;

-- 4. Fungsi internal log_admin_action(...)
CREATE OR REPLACE FUNCTION public.log_admin_action(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_summary text,
  p_before jsonb DEFAULT NULL,
  p_after jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.admin_audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    summary,
    before,
    after
  )
  VALUES (
    (SELECT auth.uid()),
    trim(p_action),
    trim(p_entity_type),
    p_entity_id,
    left(trim(p_summary), 300),
    p_before,
    p_after
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_admin_action(text, text, text, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
