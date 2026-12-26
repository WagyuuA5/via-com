-- =============================================================================
-- Migration 0027: Transactional Email Outbox, Triggers, Preferences & Queue RPCs
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Preferensi bahasa email pada profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_locale text NOT NULL DEFAULT 'id';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_preferred_locale_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_preferred_locale_check
      CHECK (preferred_locale IN ('id', 'en'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_preferred_locale(p_locale text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;
  IF p_locale NOT IN ('id', 'en') THEN
    RAISE EXCEPTION 'Locale tidak valid (hanya id atau en)' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
  SET preferred_locale = p_locale, updated_at = now()
  WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.set_preferred_locale(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_preferred_locale(text) TO authenticated;

-- 2. Pengaturan notifikasi email pada app_settings (private)
ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS app_settings_allowed_keys_chk;
ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_allowed_keys_chk CHECK (
    key IN (
      'admin_mfa_required',
      'low_stock_threshold',
      'company_profile',
      'trust_metrics',
      'delivery_schedule',
      'rfq_quote_validity_days',
      'commerce_settings',
      'warranty_config',
      'notification_settings'
    )
  );

INSERT INTO public.app_settings (key, value, is_public, description)
VALUES (
  'notification_settings',
  jsonb_build_object(
    'staff_emails', '[]'::jsonb,
    'events', jsonb_build_object(
      'rfq_submitted', true,
      'rfq_quoted', true,
      'order_created', true,
      'payment_rejected', true,
      'payment_verified', true,
      'order_shipped', true,
      'order_delivered', true,
      'delivery_confirmed', true,
      'ticket_created', true,
      'ticket_status_changed', true,
      'ticket_reply', true,
      'service_estimate_proposed', true,
      'privacy_request_received', true,
      'privacy_request_handled', true,
      'warranty_registered', true,
      'rfq_submitted_staff', true,
      'payment_proof_submitted_staff', true,
      'ticket_created_staff', true,
      'contact_message_received_staff', true,
      'privacy_request_staff', true
    )
  ),
  false,
  'Konfigurasi penerima staf (maks 5 email) dan sakelar per peristiwa email transaksional'
)
ON CONFLICT (key) DO NOTHING;

-- Perluas admin_set_setting (SIGNATURE SAMA) untuk memvalidasi notification_settings
CREATE OR REPLACE FUNCTION public.admin_set_setting(p_key text, p_value jsonb)
RETURNS public.app_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid;
  v_before public.app_settings;
  v_after public.app_settings;
  v_aal text;
  v_is_public boolean;
  v_email text;
  v_ev_key text;
  v_ev_val jsonb;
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
    'notification_settings'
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
  ELSIF jsonb_typeof(p_value) <> 'object' THEN
    RAISE EXCEPTION 'Nilai pengaturan % harus berupa objek JSON', p_key USING ERRCODE = '22023';
  END IF;

  v_is_public := p_key IN ('company_profile', 'trust_metrics');
  SELECT * INTO v_before FROM public.app_settings WHERE key = p_key;

  INSERT INTO public.app_settings (key, value, is_public, updated_by, updated_at)
  VALUES (p_key, p_value, v_is_public, v_actor, now())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value,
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
$$;

-- 3. Tabel email_outbox
CREATE TABLE IF NOT EXISTS public.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  template text NOT NULL,
  to_email text NOT NULL,
  to_user_id uuid NULL,
  locale text NOT NULL DEFAULT 'id' CHECK (locale IN ('id', 'en')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text NULL,
  available_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_queue
  ON public.email_outbox (status, available_at)
  WHERE status = 'queued';

CREATE INDEX IF NOT EXISTS idx_email_outbox_user_recent
  ON public.email_outbox (to_user_id, created_at DESC)
  WHERE to_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_outbox_created
  ON public.email_outbox (created_at DESC);

ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_outbox_admin_select" ON public.email_outbox;
CREATE POLICY "email_outbox_admin_select"
  ON public.email_outbox
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 4. Fungsi internal enqueue_email, enqueue_user_email, enqueue_staff_emails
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
SET search_path = ''
AS $$
DECLARE
  v_settings jsonb;
  v_event_enabled boolean := true;
  v_recent_cnt integer := 0;
  v_status text := 'queued';
  v_last_error text := NULL;
  v_locale text;
  v_id uuid;
BEGIN
  IF p_to_email IS NULL OR trim(p_to_email) = '' OR lower(p_to_email) LIKE '%@invalid.local' THEN
    RETURN NULL;
  END IF;

  v_locale := CASE WHEN p_locale = 'en' THEN 'en' ELSE 'id' END;

  SELECT value INTO v_settings
  FROM public.app_settings
  WHERE key = 'notification_settings';

  IF v_settings IS NOT NULL AND (v_settings -> 'events') ? p_template THEN
    v_event_enabled := COALESCE((v_settings -> 'events' ->> p_template)::boolean, true);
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
    idempotency_key,
    template,
    to_email,
    to_user_id,
    locale,
    payload,
    status,
    last_error
  )
  VALUES (
    p_idempotency_key,
    p_template,
    lower(trim(p_to_email)),
    p_to_user_id,
    v_locale,
    COALESCE(p_payload, '{}'::jsonb),
    v_status,
    v_last_error
  )
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_user_email(
  p_idempotency_key text,
  p_template text,
  p_user_id uuid,
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_locale text;
  v_anonymized timestamptz;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.email, COALESCE(p.preferred_locale, 'id'), p.anonymized_at
  INTO v_email, v_locale, v_anonymized
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.id = p_user_id;

  IF v_email IS NULL OR v_anonymized IS NOT NULL THEN
    RETURN NULL;
  END IF;

  RETURN public.enqueue_email(
    p_idempotency_key,
    p_template,
    v_email,
    p_user_id,
    v_locale,
    p_payload
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_staff_emails(
  p_idempotency_key_prefix text,
  p_template text,
  p_payload jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_settings jsonb;
  v_staff_email text;
  v_idx integer := 0;
  v_count integer := 0;
  v_id uuid;
BEGIN
  SELECT value INTO v_settings
  FROM public.app_settings
  WHERE key = 'notification_settings';

  IF v_settings IS NULL OR jsonb_typeof(v_settings -> 'staff_emails') <> 'array' THEN
    RETURN 0;
  END IF;

  FOR v_staff_email IN SELECT jsonb_array_elements_text(v_settings -> 'staff_emails') LOOP
    v_idx := v_idx + 1;
    v_id := public.enqueue_email(
      p_idempotency_key_prefix || ':staff:' || v_idx::text,
      p_template,
      v_staff_email,
      NULL,
      'id',
      p_payload
    );
    IF v_id IS NOT NULL THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- 5. RPC antrean untuk Edge Function (service_role only) + retry admin
CREATE OR REPLACE FUNCTION public.claim_email_batch(p_limit integer DEFAULT 20)
RETURNS SETOF public.email_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_lim integer;
BEGIN
  v_lim := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);

  RETURN QUERY
  WITH picked AS (
    SELECT id
    FROM public.email_outbox
    WHERE status = 'queued'
      AND available_at <= now()
    ORDER BY available_at ASC, created_at ASC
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
$$;

CREATE OR REPLACE FUNCTION public.mark_email_sent(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.email_outbox
  SET status = 'sent',
      sent_at = now(),
      last_error = NULL
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_email_failed(p_id uuid, p_error text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_attempts integer;
BEGIN
  SELECT attempts INTO v_attempts FROM public.email_outbox WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_attempts >= 5 THEN
    UPDATE public.email_outbox
    SET status = 'failed',
        last_error = left(COALESCE(p_error, 'unknown_error'), 500)
    WHERE id = p_id;
  ELSE
    UPDATE public.email_outbox
    SET status = 'queued',
        last_error = left(COALESCE(p_error, 'unknown_error'), 500),
        available_at = now() + (power(2, GREATEST(v_attempts, 1)) * interval '1 minute')
    WHERE id = p_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_retry_email(p_id uuid)
RETURNS public.email_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.email_outbox;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.email_outbox WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Email outbox tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.status <> 'failed' THEN
    RAISE EXCEPTION 'Hanya email berstatus failed yang dapat dikirim ulang' USING ERRCODE = '22023';
  END IF;

  UPDATE public.email_outbox
  SET status = 'queued',
      attempts = 0,
      last_error = NULL,
      available_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'email.retry',
    'email_outbox',
    p_id::text,
    format('Mengantrekan ulang email %s (%s)', v_row.template, v_row.id::text),
    jsonb_build_object('status', 'failed'),
    jsonb_build_object('status', 'queued')
  );

  RETURN v_row;
END;
$$;

-- Cabut seluruh hak EXECUTE fungsi internal dari PUBLIC/anon/authenticated
REVOKE ALL ON FUNCTION public.enqueue_email(text, text, text, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_user_email(text, text, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_staff_emails(text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_email_batch(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_email_sent(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_email_failed(uuid, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_email_batch(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_email_sent(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_email_failed(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.admin_retry_email(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_retry_email(uuid) TO authenticated;

-- 6. Trigger per peristiwa (tanpa PII berlebih, tanpa bukti bayar, tanpa alamat lengkap)

-- 6a. RFQ: rfq_submitted (+ staff), rfq_quoted
CREATE OR REPLACE FUNCTION public.trg_email_rfq()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref text;
BEGIN
  v_ref := COALESCE(NEW.rfq_number, left(NEW.id::text, 8));

  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_user_email(
      'rfq_submitted:' || NEW.id::text,
      'rfq_submitted',
      NEW.user_id,
      jsonb_build_object(
        'ref_number', v_ref,
        'entity_id', NEW.id,
        'status', NEW.status::text,
        'link_path', '/akun/penawaran/' || NEW.id::text
      )
    );
    PERFORM public.enqueue_staff_emails(
      'rfq_submitted_staff:' || NEW.id::text,
      'rfq_submitted_staff',
      jsonb_build_object(
        'ref_number', v_ref,
        'entity_id', NEW.id,
        'company_name', left(COALESCE(NEW.company_name, ''), 80),
        'link_path', '/admin/rfq/' || NEW.id::text
      )
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'quoted' AND (
      OLD.status IS DISTINCT FROM NEW.status
      OR OLD.quote_version IS DISTINCT FROM NEW.quote_version
    ) THEN
      PERFORM public.enqueue_user_email(
        'rfq_quoted:' || NEW.id::text || ':v' || COALESCE(NEW.quote_version, 1)::text,
        'rfq_quoted',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'quote_version', COALESCE(NEW.quote_version, 1),
          'valid_until', NEW.quote_valid_until,
          'link_path', '/akun/penawaran/' || NEW.id::text
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_rfq ON public.rfq;
CREATE TRIGGER trg_email_rfq
  AFTER INSERT OR UPDATE ON public.rfq
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_rfq();

-- 6b. Orders: order_created, payment_proof_submitted_staff, payment_rejected, payment_verified, order_shipped, order_delivered, delivery_confirmed
CREATE OR REPLACE FUNCTION public.trg_email_orders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref text;
BEGIN
  v_ref := COALESCE(NEW.order_number, left(NEW.id::text, 8));

  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_user_email(
      'order_created:' || NEW.id::text,
      'order_created',
      NEW.user_id,
      jsonb_build_object(
        'ref_number', v_ref,
        'entity_id', NEW.id,
        'total', NEW.total,
        'expires_at', NEW.expires_at,
        'link_path', '/akun/pesanan/' || NEW.id::text || '/bayar'
      )
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.payment_status = 'proof_submitted' AND OLD.payment_status IS DISTINCT FROM 'proof_submitted' THEN
      PERFORM public.enqueue_staff_emails(
        'payment_proof_submitted_staff:' || NEW.id::text || ':' || COALESCE(extract(epoch FROM NEW.updated_at)::bigint::text, '0'),
        'payment_proof_submitted_staff',
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'link_path', '/admin/pesanan/' || NEW.id::text
        )
      );
    END IF;

    IF NEW.payment_status = 'failed' AND OLD.payment_status IS DISTINCT FROM 'failed' THEN
      PERFORM public.enqueue_user_email(
        'payment_rejected:' || NEW.id::text || ':' || COALESCE(extract(epoch FROM NEW.updated_at)::bigint::text, '0'),
        'payment_rejected',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'link_path', '/akun/pesanan/' || NEW.id::text || '/bayar'
        )
      );
    END IF;

    IF NEW.payment_status = 'paid' AND OLD.payment_status IS DISTINCT FROM 'paid' THEN
      PERFORM public.enqueue_user_email(
        'payment_verified:' || NEW.id::text,
        'payment_verified',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'link_path', '/akun/pesanan/' || NEW.id::text
        )
      );
    END IF;

    IF NEW.status = 'shipped' AND OLD.status IS DISTINCT FROM 'shipped' THEN
      PERFORM public.enqueue_user_email(
        'order_shipped:' || NEW.id::text,
        'order_shipped',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'courier_name', NEW.courier_name,
          'tracking_number', NEW.tracking_number,
          'link_path', '/akun/pesanan/' || NEW.id::text
        )
      );
    END IF;

    IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN
      PERFORM public.enqueue_user_email(
        'order_delivered:' || NEW.id::text,
        'order_delivered',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'link_path', '/akun/pesanan/' || NEW.id::text
        )
      );
    END IF;

    IF NEW.delivery_confirmed_at IS NOT NULL
       AND OLD.delivery_confirmed_at IS DISTINCT FROM NEW.delivery_confirmed_at THEN
      PERFORM public.enqueue_user_email(
        'delivery_confirmed:' || NEW.id::text || ':' || COALESCE(NEW.confirmed_delivery_date::text, ''),
        'delivery_confirmed',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'delivery_date', NEW.confirmed_delivery_date,
          'delivery_window', NEW.confirmed_delivery_window,
          'link_path', '/akun/pesanan/' || NEW.id::text
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_orders ON public.orders;
CREATE TRIGGER trg_email_orders
  AFTER INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_orders();

-- 6c. Service Tickets: ticket_created (+ staff), ticket_status_changed, service_estimate_proposed
CREATE OR REPLACE FUNCTION public.trg_email_service_tickets()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref text;
BEGIN
  v_ref := COALESCE(NEW.ticket_number, left(NEW.id::text, 8));

  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_user_email(
      'ticket_created:' || NEW.id::text,
      'ticket_created',
      NEW.user_id,
      jsonb_build_object(
        'ref_number', v_ref,
        'entity_id', NEW.id,
        'status', NEW.status::text,
        'link_path', '/akun/servis/' || NEW.id::text
      )
    );
    PERFORM public.enqueue_staff_emails(
      'ticket_created_staff:' || NEW.id::text,
      'ticket_created_staff',
      jsonb_build_object(
        'ref_number', v_ref,
        'entity_id', NEW.id,
        'link_path', '/admin/servis/' || NEW.id::text
      )
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM public.enqueue_user_email(
        'ticket_status_changed:' || NEW.id::text || ':' || NEW.status::text,
        'ticket_status_changed',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'status', NEW.status::text,
          'link_path', '/akun/servis/' || NEW.id::text
        )
      );
    END IF;

    IF NEW.estimate_status = 'proposed' AND (
      OLD.estimate_status IS DISTINCT FROM 'proposed'
      OR OLD.estimated_cost IS DISTINCT FROM NEW.estimated_cost
    ) THEN
      PERFORM public.enqueue_user_email(
        'service_estimate_proposed:' || NEW.id::text || ':' || COALESCE(NEW.estimated_cost::text, '0'),
        'service_estimate_proposed',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', v_ref,
          'entity_id', NEW.id,
          'estimated_cost', NEW.estimated_cost,
          'valid_until', NEW.estimate_valid_until,
          'link_path', '/akun/servis/' || NEW.id::text
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_service_tickets ON public.service_tickets;
CREATE TRIGGER trg_email_service_tickets
  AFTER INSERT OR UPDATE ON public.service_tickets
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_service_tickets();

-- 6d. Ticket Events: ticket_reply (HANYA is_internal = false dan bukan oleh pemilik tiket)
CREATE OR REPLACE FUNCTION public.trg_email_ticket_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ticket public.service_tickets;
BEGIN
  IF NEW.is_internal = true THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.event_type, '') NOT IN ('admin_reply', 'reply') THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_ticket FROM public.service_tickets WHERE id = NEW.ticket_id;
  IF NOT FOUND OR v_ticket.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.created_by IS NOT DISTINCT FROM v_ticket.user_id THEN
    RETURN NEW;
  END IF;

  PERFORM public.enqueue_user_email(
    'ticket_reply:' || NEW.id::text,
    'ticket_reply',
    v_ticket.user_id,
    jsonb_build_object(
      'ref_number', COALESCE(v_ticket.ticket_number, left(v_ticket.id::text, 8)),
      'entity_id', v_ticket.id,
      'link_path', '/akun/servis/' || v_ticket.id::text
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_ticket_events ON public.ticket_events;
CREATE TRIGGER trg_email_ticket_events
  AFTER INSERT ON public.ticket_events
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_ticket_events();

-- 6e. Privacy Requests: privacy_request_received (+ staff), privacy_request_handled
CREATE OR REPLACE FUNCTION public.trg_email_privacy_requests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_user_email(
      'privacy_request_received:' || NEW.id::text,
      'privacy_request_received',
      NEW.user_id,
      jsonb_build_object(
        'ref_number', left(NEW.id::text, 8),
        'entity_id', NEW.id,
        'request_type', NEW.type,
        'link_path', '/akun/privasi'
      )
    );
    PERFORM public.enqueue_staff_emails(
      'privacy_request_staff:' || NEW.id::text,
      'privacy_request_staff',
      jsonb_build_object(
        'ref_number', left(NEW.id::text, 8),
        'entity_id', NEW.id,
        'request_type', NEW.type,
        'link_path', '/admin/privasi'
      )
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IN ('done', 'rejected') AND OLD.status IS DISTINCT FROM NEW.status THEN
      PERFORM public.enqueue_user_email(
        'privacy_request_handled:' || NEW.id::text || ':' || NEW.status,
        'privacy_request_handled',
        NEW.user_id,
        jsonb_build_object(
          'ref_number', left(NEW.id::text, 8),
          'entity_id', NEW.id,
          'status', NEW.status,
          'link_path', '/akun/privasi'
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_privacy_requests ON public.privacy_requests;
CREATE TRIGGER trg_email_privacy_requests
  AFTER INSERT OR UPDATE ON public.privacy_requests
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_privacy_requests();

-- 6f. Warranties: warranty_registered (saat tertaut ke user_id)
CREATE OR REPLACE FUNCTION public.trg_email_warranties()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL AND (
    TG_OP = 'INSERT' OR OLD.user_id IS DISTINCT FROM NEW.user_id
  ) THEN
    PERFORM public.enqueue_user_email(
      'warranty_registered:' || NEW.id::text || ':' || NEW.user_id::text,
      'warranty_registered',
      NEW.user_id,
      jsonb_build_object(
        'ref_number', NEW.serial_number,
        'entity_id', NEW.id,
        'end_date', NEW.end_date,
        'link_path', '/akun/garansi'
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_warranties ON public.warranties;
CREATE TRIGGER trg_email_warranties
  AFTER INSERT OR UPDATE ON public.warranties
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_warranties();

-- 6g. Contact Messages: contact_message_received_staff (tanpa isi pesan)
CREATE OR REPLACE FUNCTION public.trg_email_contact_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.enqueue_staff_emails(
    'contact_message_received_staff:' || NEW.id::text,
    'contact_message_received_staff',
    jsonb_build_object(
      'ref_number', left(NEW.id::text, 8),
      'entity_id', NEW.id,
      'subject', left(COALESCE(NEW.subject, ''), 80),
      'link_path', '/admin/pesan'
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_contact_messages ON public.contact_messages;
CREATE TRIGGER trg_email_contact_messages
  AFTER INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.trg_email_contact_messages();

-- Cabut EXECUTE semua trigger function dari PUBLIC/anon/authenticated
REVOKE ALL ON FUNCTION public.trg_email_rfq() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_orders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_service_tickets() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_ticket_events() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_privacy_requests() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_warranties() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_email_contact_messages() FROM PUBLIC, anon, authenticated;
