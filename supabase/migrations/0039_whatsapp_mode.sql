-- ==========================================================================
-- Migration 0039: Pengaturan Mode Tombol WhatsApp (Fase 13 Bagian 6)
-- Target Supabase project: v-com-id (xxygmrowmxiutzynbojl)
-- Menambah kunci app_settings.whatsapp_mode ('chooser' | 'first' | 'round_robin')
-- dengan is_public = true, memperbarui admin_set_setting dengan SIGNATURE SAMA.
-- ==========================================================================

ALTER TABLE public.app_settings
  DROP CONSTRAINT IF EXISTS app_settings_allowed_keys_chk;

ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_allowed_keys_chk CHECK (
    key = ANY (ARRAY[
      'admin_mfa_required'::text,
      'low_stock_threshold'::text,
      'company_profile'::text,
      'trust_metrics'::text,
      'delivery_schedule'::text,
      'rfq_quote_validity_days'::text,
      'commerce_settings'::text,
      'warranty_config'::text,
      'notification_settings'::text,
      'whatsapp_contacts'::text,
      'whatsapp_mode'::text,
      'email_daily_cap'::text
    ])
  );

INSERT INTO public.app_settings (key, value, is_public)
VALUES ('whatsapp_mode', '"chooser"'::jsonb, true)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_set_setting(p_key text, p_value jsonb)
RETURNS public.app_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_actor uuid;
  v_before public.app_settings;
  v_after public.app_settings;
  v_aal text;
  v_is_public boolean;
  v_email text;
  v_ev_key text;
  v_ev_val jsonb;
  v_item jsonb;
  v_num text;
  v_mode text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_actor := (SELECT auth.uid());

  IF p_key NOT IN (
    'admin_mfa_required',
    'low_stock_threshold',
    'company_profile',
    'trust_metrics',
    'delivery_schedule',
    'rfq_quote_validity_days',
    'commerce_settings',
    'warranty_config',
    'notification_settings',
    'whatsapp_contacts',
    'whatsapp_mode',
    'email_daily_cap'
  ) THEN
    RAISE EXCEPTION 'Kunci pengaturan tidak diizinkan: %', p_key USING ERRCODE = '22023';
  END IF;

  IF p_key = 'admin_mfa_required' THEN
    IF jsonb_typeof(p_value) <> 'boolean' THEN
      RAISE EXCEPTION 'admin_mfa_required harus bernilai boolean' USING ERRCODE = '22023';
    END IF;
    v_aal := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', 'aal1');
    IF p_value = 'true'::jsonb AND v_aal <> 'aal2' THEN
      RAISE EXCEPTION 'Aktivasi wajib MFA harus dilakukan dari sesi yang sudah terverifikasi TOTP (aal2).' USING ERRCODE = '42501';
    END IF;
  ELSIF p_key = 'low_stock_threshold' THEN
    IF jsonb_typeof(p_value) <> 'number' OR (p_value::text)::integer < 0 OR (p_value::text)::integer > 1000 THEN
      RAISE EXCEPTION 'low_stock_threshold harus bilangan bulat 0..1000' USING ERRCODE = '22023';
    END IF;
  ELSIF p_key = 'rfq_quote_validity_days' THEN
    IF jsonb_typeof(p_value) <> 'number' OR (p_value::text)::integer < 1 OR (p_value::text)::integer > 90 THEN
      RAISE EXCEPTION 'rfq_quote_validity_days harus bilangan bulat 1..90' USING ERRCODE = '22023';
    END IF;
  ELSIF p_key = 'email_daily_cap' THEN
    IF jsonb_typeof(p_value) <> 'number' OR (p_value::text)::integer < 1 OR (p_value::text)::integer > 500 THEN
      RAISE EXCEPTION 'email_daily_cap harus bilangan bulat 1..500' USING ERRCODE = '22023';
    END IF;
  ELSIF p_key = 'whatsapp_mode' THEN
    IF jsonb_typeof(p_value) <> 'string' THEN
      RAISE EXCEPTION 'whatsapp_mode harus berupa string (chooser, first, atau round_robin)' USING ERRCODE = '22023';
    END IF;
    v_mode := p_value #>> '{}';
    IF v_mode NOT IN ('chooser', 'first', 'round_robin') THEN
      RAISE EXCEPTION 'whatsapp_mode tidak valid: % (harus chooser, first, atau round_robin)', v_mode USING ERRCODE = '22023';
    END IF;
  ELSIF p_key = 'warranty_config' THEN
    IF jsonb_typeof(p_value) <> 'object' THEN
      RAISE EXCEPTION 'warranty_config harus berupa objek JSON' USING ERRCODE = '22023';
    END IF;
    IF p_value ? 'default_months' AND jsonb_typeof(p_value -> 'default_months') <> 'null' THEN
      IF jsonb_typeof(p_value -> 'default_months') <> 'number'
         OR (p_value ->> 'default_months')::integer < 1
         OR (p_value ->> 'default_months')::integer > 120 THEN
        RAISE EXCEPTION 'warranty_config.default_months harus antara 1 dan 120 bulan' USING ERRCODE = '22023';
      END IF;
    END IF;
  ELSIF p_key = 'notification_settings' THEN
    IF jsonb_typeof(p_value) <> 'object' THEN
      RAISE EXCEPTION 'notification_settings harus berupa objek JSON' USING ERRCODE = '22023';
    END IF;
    IF NOT (p_value ? 'staff_emails') OR jsonb_typeof(p_value -> 'staff_emails') <> 'array' THEN
      RAISE EXCEPTION 'notification_settings.staff_emails harus berupa array' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_value -> 'staff_emails') > 5 THEN
      RAISE EXCEPTION 'Maksimal 5 alamat email penerima staf' USING ERRCODE = '22023';
    END IF;
    FOR v_email IN SELECT jsonb_array_elements_text(p_value -> 'staff_emails') LOOP
      IF v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
        RAISE EXCEPTION 'Format email staf tidak valid: %', v_email USING ERRCODE = '22023';
      END IF;
    END LOOP;
    IF NOT (p_value ? 'events') OR jsonb_typeof(p_value -> 'events') <> 'object' THEN
      RAISE EXCEPTION 'notification_settings.events harus berupa objek boolean' USING ERRCODE = '22023';
    END IF;
    FOR v_ev_key, v_ev_val IN SELECT key, value FROM jsonb_each(p_value -> 'events') LOOP
      IF jsonb_typeof(v_ev_val) <> 'boolean' THEN
        RAISE EXCEPTION 'Sakelar peristiwa % harus bernilai boolean', v_ev_key USING ERRCODE = '22023';
      END IF;
    END LOOP;
  ELSIF p_key = 'whatsapp_contacts' THEN
    IF jsonb_typeof(p_value) <> 'array' OR jsonb_array_length(p_value) > 5 THEN
      RAISE EXCEPTION 'whatsapp_contacts harus berupa array JSON maksimal 5 kontak' USING ERRCODE = '22023';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_value) LOOP
      IF jsonb_typeof(v_item) <> 'object'
         OR COALESCE(char_length(trim(v_item ->> 'id')), 0) < 1
         OR COALESCE(char_length(trim(v_item ->> 'label')), 0) NOT BETWEEN 1 AND 50
         OR jsonb_typeof(v_item -> 'active') <> 'boolean' THEN
        RAISE EXCEPTION 'Struktur item whatsapp_contacts tidak valid' USING ERRCODE = '22023';
      END IF;
      v_num := regexp_replace(COALESCE(v_item ->> 'number', ''), '[^0-9]', '', 'g');
      IF v_num !~ '^[1-9][0-9]{9,14}$' THEN
        RAISE EXCEPTION 'Nomor WhatsApp pada item "%" tidak valid (10-15 digit)', COALESCE(v_item ->> 'label', '') USING ERRCODE = '22023';
      END IF;
    END LOOP;
  ELSIF jsonb_typeof(p_value) <> 'object' THEN
    RAISE EXCEPTION 'Nilai pengaturan % harus berupa objek JSON', p_key USING ERRCODE = '22023';
  END IF;

  v_is_public := p_key IN ('company_profile', 'trust_metrics', 'whatsapp_contacts', 'whatsapp_mode');

  SELECT * INTO v_before FROM public.app_settings WHERE key = p_key;

  INSERT INTO public.app_settings (key, value, is_public, updated_by, updated_at)
  VALUES (p_key, p_value, v_is_public, v_actor, now())
  ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    is_public = EXCLUDED.is_public,
    updated_by = v_actor,
    updated_at = now()
  RETURNING * INTO v_after;

  PERFORM public.log_admin_action(
    'setting.update',
    'app_settings',
    p_key,
    format('Memperbarui pengaturan %s', p_key),
    CASE WHEN v_before.key IS NOT NULL THEN jsonb_build_object('value', v_before.value) ELSE NULL END,
    jsonb_build_object('value', v_after.value)
  );

  RETURN v_after;
END;
$function$;
