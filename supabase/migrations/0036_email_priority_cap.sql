-- =============================================================================
-- Migration 0036: Prioritas & Batas Harian Email Outbox (Mode Gratis)
-- =============================================================================
-- - Menambah kolom email_outbox.priority (1 kritis, 2 normal, 3 rendah)
-- - Menambah app_settings.email_daily_cap (bawaan 90, validasi 1..500)
-- - Memperbarui enqueue_email & claim_email_batch (SIGNATURE SAMA)
--   * claim_email_batch mengurutkan berdasarkan priority ASC, available_at ASC
--   * Mengembalikan 0 baris bila terkirim hari ini (Asia/Jakarta) >= batas
--   * Menandai email prioritas 3 yang > 3 hari sebagai 'skipped'
-- =============================================================================

ALTER TABLE public.email_outbox
  ADD COLUMN IF NOT EXISTS priority smallint NOT NULL DEFAULT 2;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'email_outbox_priority_chk'
  ) THEN
    ALTER TABLE public.email_outbox
      ADD CONSTRAINT email_outbox_priority_chk CHECK (priority BETWEEN 1 AND 3);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_email_outbox_queue_priority
  ON public.email_outbox (priority ASC, available_at ASC, created_at ASC)
  WHERE status = 'queued';

-- Perluas whitelist kunci app_settings dengan email_daily_cap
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
      'email_daily_cap'::text
    ])
  );

INSERT INTO public.app_settings (key, value, is_public)
VALUES ('email_daily_cap', '90'::jsonb, false)
ON CONFLICT (key) DO NOTHING;

-- Perbarui admin_set_setting (signature & return type SAMA: RETURNS public.app_settings)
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

  v_is_public := p_key IN ('company_profile', 'trust_metrics', 'whatsapp_contacts');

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

-- Perbarui enqueue_email (signature sama) untuk mengisi priority berdasarkan template
CREATE OR REPLACE FUNCTION public.enqueue_email(
  p_idempotency_key text,
  p_template text,
  p_to_email text,
  p_to_user_id uuid,
  p_locale text,
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_settings jsonb;
  v_event_enabled boolean := true;
  v_recent_cnt integer := 0;
  v_status text := 'queued';
  v_last_error text := NULL;
  v_locale text;
  v_tpl text;
  v_priority smallint := 2;
  v_id uuid;
BEGIN
  IF p_to_email IS NULL OR trim(p_to_email) = '' OR lower(p_to_email) LIKE '%@invalid.local' THEN
    RETURN NULL;
  END IF;

  v_locale := CASE WHEN p_locale = 'en' THEN 'en' ELSE 'id' END;
  v_tpl := COALESCE(NULLIF(trim(p_template), ''), 'unknown');

  -- Prioritas: 1 kritis, 2 normal, 3 rendah
  IF v_tpl IN (
    'payment_verified', 'payment_rejected', 'order_created', 'order_shipped',
    'order_delivered', 'rfq_quoted', 'rfq_submitted', 'ticket_created',
    'ticket_reply', 'ticket_status_changed', 'service_estimate_proposed'
  ) THEN
    v_priority := 1;
  ELSIF v_tpl IN (
    'delivery_confirmed', 'warranty_registered', 'privacy_request_received',
    'privacy_request_handled', 'rfq_submitted_staff', 'payment_proof_submitted_staff',
    'ticket_created_staff', 'privacy_request_staff', 'contact_message_received_staff'
  ) THEN
    v_priority := 2;
  ELSE
    v_priority := 3;
  END IF;

  SELECT value INTO v_settings FROM public.app_settings WHERE key = 'notification_settings';
  IF v_settings IS NOT NULL AND (v_settings -> 'events') ? v_tpl THEN
    v_event_enabled := COALESCE((v_settings -> 'events' ->> v_tpl)::boolean, true);
  END IF;

  IF NOT v_event_enabled THEN
    v_status := 'skipped';
    v_last_error := 'event_disabled';
  ELSIF p_to_user_id IS NOT NULL THEN
    SELECT count(*) INTO v_recent_cnt
    FROM public.email_outbox
    WHERE to_user_id = p_to_user_id
      AND created_at >= now() - interval '1 hour'
      AND status IN ('queued', 'sending', 'sent');
    IF v_recent_cnt >= 30 THEN
      v_status := 'skipped';
      v_last_error := 'rate_limit_30_per_hour';
    END IF;
  END IF;

  INSERT INTO public.email_outbox (
    idempotency_key, template, to_email, to_user_id, locale, payload, status, last_error, priority
  )
  VALUES (
    p_idempotency_key, v_tpl, lower(trim(p_to_email)), p_to_user_id, v_locale,
    COALESCE(p_payload, '{}'::jsonb), v_status, v_last_error, v_priority
  )
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_id;

  RETURN v_id;
EXCEPTION WHEN OTHERS THEN
  BEGIN
    INSERT INTO public.email_outbox (
      idempotency_key, template, to_email, to_user_id, locale, payload, status, last_error, priority
    )
    VALUES (
      'err:' || gen_random_uuid()::text,
      COALESCE(NULLIF(trim(p_template), ''), 'unknown'),
      COALESCE(NULLIF(lower(trim(p_to_email)), ''), 'failed@invalid.local'),
      p_to_user_id, 'id', '{}'::jsonb, 'failed', left(SQLERRM, 300), 2
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NULL;
END;
$function$;

-- Perbarui claim_email_batch (signature sama) dengan urutan prioritas & batas harian Asia/Jakarta
CREATE OR REPLACE FUNCTION public.claim_email_batch(p_limit integer DEFAULT 20)
RETURNS SETOF public.email_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_lim integer;
  v_cap integer := 90;
  v_cap_raw jsonb;
  v_sent_today integer := 0;
  v_remaining integer := 0;
BEGIN
  -- Tandai email prioritas 3 yang > 3 hari tidak terkirim sebagai 'skipped'
  UPDATE public.email_outbox
  SET status = 'skipped',
      last_error = 'expired_low_priority_3d'
  WHERE status = 'queued'
    AND priority = 3
    AND created_at < now() - interval '3 days';

  SELECT value INTO v_cap_raw FROM public.app_settings WHERE key = 'email_daily_cap';
  IF v_cap_raw IS NOT NULL AND jsonb_typeof(v_cap_raw) = 'number' THEN
    v_cap := LEAST(GREATEST((v_cap_raw #>> '{}')::integer, 1), 500);
  END IF;

  SELECT count(*)::integer INTO v_sent_today
  FROM public.email_outbox
  WHERE status = 'sent'
    AND sent_at IS NOT NULL
    AND (sent_at AT TIME ZONE 'Asia/Jakarta')::date = (now() AT TIME ZONE 'Asia/Jakarta')::date;

  v_remaining := v_cap - v_sent_today;
  IF v_remaining <= 0 THEN
    RETURN;
  END IF;

  v_lim := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50, v_remaining);

  RETURN QUERY
  WITH picked AS (
    SELECT id
    FROM public.email_outbox
    WHERE status = 'queued'
      AND available_at <= now()
    ORDER BY priority ASC, available_at ASC, created_at ASC
    LIMIT v_lim
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.email_outbox e
  SET status = 'sending',
      attempts = e.attempts + 1
  FROM picked
  WHERE e.id = picked.id
  RETURNING e.*;
END;
$function$;

-- Pastikan hak EXECUTE tetap sesuai aturan (internal service-only untuk enqueue/claim)
REVOKE ALL ON FUNCTION public.enqueue_email(text, text, text, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_email_batch(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, text, text, uuid, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_email_batch(integer) TO service_role;
REVOKE ALL ON FUNCTION public.admin_set_setting(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_setting(text, jsonb) TO authenticated;
