-- =============================================================================
-- Migration 0019c: MFA Lockout Guard pada admin_set_setting
-- Mencegah penguncian seluruh admin: mengaktifkan admin_mfa_required = true
-- DITOLAK jika JWT sesi saat ini bukan aal2.
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_set_setting(
  p_key text,
  p_value jsonb
)
RETURNS public.app_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_is_public boolean;
  v_before jsonb := NULL;
  v_row public.app_settings;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());

  IF p_key NOT IN ('admin_mfa_required', 'low_stock_threshold', 'company_profile', 'trust_metrics') THEN
    RAISE EXCEPTION 'Kunci pengaturan "%" tidak dikenali atau tidak diizinkan.', COALESCE(p_key, '') USING ERRCODE = 'P0001';
  END IF;

  IF p_value IS NULL THEN
    RAISE EXCEPTION 'Nilai pengaturan tidak boleh null.' USING ERRCODE = 'P0001';
  END IF;

  IF p_key = 'admin_mfa_required' THEN
    IF jsonb_typeof(p_value) <> 'boolean' THEN
      RAISE EXCEPTION 'admin_mfa_required harus bernilai boolean (true/false).' USING ERRCODE = 'P0001';
    END IF;
    IF (p_value #>> '{}')::boolean = true
       AND COALESCE((SELECT auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' THEN
      RAISE EXCEPTION 'Aktifkan dan verifikasi MFA TOTP (AAL2) pada sesi Anda terlebih dahulu sebelum mewajibkan admin_mfa_required.'
        USING ERRCODE = '42501';
    END IF;
    v_is_public := false;
  ELSIF p_key = 'low_stock_threshold' THEN
    IF jsonb_typeof(p_value) <> 'number' OR (p_value #>> '{}')::integer < 0 OR (p_value #>> '{}')::integer > 1000 THEN
      RAISE EXCEPTION 'low_stock_threshold harus bilangan bulat antara 0 hingga 1000.' USING ERRCODE = 'P0001';
    END IF;
    v_is_public := false;
  ELSE
    IF jsonb_typeof(p_value) <> 'object' THEN
      RAISE EXCEPTION 'Pengaturan % harus berupa objek JSON.', p_key USING ERRCODE = 'P0001';
    END IF;
    v_is_public := true;
  END IF;

  SELECT value INTO v_before FROM public.app_settings WHERE key = p_key;

  INSERT INTO public.app_settings (key, value, is_public, updated_by, updated_at)
  VALUES (p_key, p_value, v_is_public, v_uid, now())
  ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    is_public = EXCLUDED.is_public,
    updated_by = v_uid,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'setting_updated',
    'app_settings',
    p_key,
    format('Memperbarui pengaturan %s', p_key),
    v_before,
    p_value
  );

  RETURN v_row;
END;
$$;
