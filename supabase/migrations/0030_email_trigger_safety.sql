-- =============================================================================
-- Migration 0030: Email Trigger Fault-Tolerance (Non-Blocking Business Tx) & plpgsql_check
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- Semua fungsi menggunakan CREATE OR REPLACE dengan SIGNATURE YANG SAMA.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS plpgsql_check WITH SCHEMA extensions;

-- 1. enqueue_email tahan galat: tidak pernah menggagalkan transaksi pemanggil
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
    idempotency_key, template, to_email, to_user_id, locale, payload, status, last_error
  )
  VALUES (
    p_idempotency_key,
    COALESCE(NULLIF(trim(p_template), ''), 'unknown'),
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
EXCEPTION WHEN OTHERS THEN
  -- Jangan pernah membatalkan transaksi bisnis utama bila outbox gagal
  BEGIN
    INSERT INTO public.email_outbox (
      idempotency_key, template, to_email, to_user_id, locale, payload, status, last_error
    )
    VALUES (
      'err:' || gen_random_uuid()::text,
      COALESCE(NULLIF(trim(p_template), ''), 'unknown'),
      COALESCE(NULLIF(lower(trim(p_to_email)), ''), 'failed@invalid.local'),
      p_to_user_id,
      'id',
      '{}'::jsonb,
      'failed',
      left(SQLERRM, 300)
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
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

  RETURN public.enqueue_email(p_idempotency_key, p_template, v_email, p_user_id, v_locale, p_payload);
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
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
      p_template, v_staff_email, NULL, 'id', p_payload
    );
    IF v_id IS NOT NULL THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  RETURN 0;
END;
$$;

-- 2. Seluruh 7 fungsi trigger dibungkus EXCEPTION WHEN OTHERS -> RETURN NEW
CREATE OR REPLACE FUNCTION public.trg_email_rfq()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ref text;
BEGIN
  BEGIN
    v_ref := COALESCE(NEW.rfq_number, left(NEW.id::text, 8));
    IF TG_OP = 'INSERT' THEN
      PERFORM public.enqueue_user_email('rfq_submitted:' || NEW.id::text, 'rfq_submitted', NEW.user_id,
        jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'status', NEW.status::text, 'link_path', '/akun/penawaran/' || NEW.id::text));
      PERFORM public.enqueue_staff_emails('rfq_submitted_staff:' || NEW.id::text, 'rfq_submitted_staff',
        jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'company_name', left(COALESCE(NEW.company_name, ''), 80), 'link_path', '/admin/rfq/' || NEW.id::text));
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.status = 'quoted' AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.quote_version IS DISTINCT FROM NEW.quote_version) THEN
        PERFORM public.enqueue_user_email('rfq_quoted:' || NEW.id::text || ':v' || COALESCE(NEW.quote_version, 1)::text, 'rfq_quoted', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'quote_version', COALESCE(NEW.quote_version, 1), 'valid_until', NEW.quote_valid_until, 'link_path', '/akun/penawaran/' || NEW.id::text));
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_orders()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ref text;
BEGIN
  BEGIN
    v_ref := COALESCE(NEW.order_number, left(NEW.id::text, 8));
    IF TG_OP = 'INSERT' THEN
      PERFORM public.enqueue_user_email('order_created:' || NEW.id::text, 'order_created', NEW.user_id,
        jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'total', NEW.total, 'expires_at', NEW.expires_at, 'link_path', '/akun/pesanan/' || NEW.id::text || '/bayar'));
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.payment_status = 'proof_submitted' AND OLD.payment_status IS DISTINCT FROM 'proof_submitted' THEN
        PERFORM public.enqueue_staff_emails('payment_proof_submitted_staff:' || NEW.id::text || ':' || COALESCE(extract(epoch FROM NEW.updated_at)::bigint::text, '0'), 'payment_proof_submitted_staff',
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'link_path', '/admin/pesanan/' || NEW.id::text));
      END IF;
      IF NEW.payment_status = 'failed' AND OLD.payment_status IS DISTINCT FROM 'failed' THEN
        PERFORM public.enqueue_user_email('payment_rejected:' || NEW.id::text || ':' || COALESCE(extract(epoch FROM NEW.updated_at)::bigint::text, '0'), 'payment_rejected', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'link_path', '/akun/pesanan/' || NEW.id::text || '/bayar'));
      END IF;
      IF NEW.payment_status = 'paid' AND OLD.payment_status IS DISTINCT FROM 'paid' THEN
        PERFORM public.enqueue_user_email('payment_verified:' || NEW.id::text, 'payment_verified', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'link_path', '/akun/pesanan/' || NEW.id::text));
      END IF;
      IF NEW.status = 'shipped' AND OLD.status IS DISTINCT FROM 'shipped' THEN
        PERFORM public.enqueue_user_email('order_shipped:' || NEW.id::text, 'order_shipped', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'courier_name', NEW.courier_name, 'tracking_number', NEW.tracking_number, 'link_path', '/akun/pesanan/' || NEW.id::text));
      END IF;
      IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN
        PERFORM public.enqueue_user_email('order_delivered:' || NEW.id::text, 'order_delivered', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'link_path', '/akun/pesanan/' || NEW.id::text));
      END IF;
      IF NEW.delivery_confirmed_at IS NOT NULL AND OLD.delivery_confirmed_at IS DISTINCT FROM NEW.delivery_confirmed_at THEN
        PERFORM public.enqueue_user_email('delivery_confirmed:' || NEW.id::text || ':' || COALESCE(NEW.confirmed_delivery_date::text, ''), 'delivery_confirmed', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'delivery_date', NEW.confirmed_delivery_date, 'delivery_window', NEW.confirmed_delivery_window, 'link_path', '/akun/pesanan/' || NEW.id::text));
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_service_tickets()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ref text;
BEGIN
  BEGIN
    v_ref := COALESCE(NEW.ticket_number, left(NEW.id::text, 8));
    IF TG_OP = 'INSERT' THEN
      PERFORM public.enqueue_user_email('ticket_created:' || NEW.id::text, 'ticket_created', NEW.user_id,
        jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'status', NEW.status::text, 'link_path', '/akun/servis/' || NEW.id::text));
      PERFORM public.enqueue_staff_emails('ticket_created_staff:' || NEW.id::text, 'ticket_created_staff',
        jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'link_path', '/admin/servis/' || NEW.id::text));
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        PERFORM public.enqueue_user_email('ticket_status_changed:' || NEW.id::text || ':' || NEW.status::text, 'ticket_status_changed', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'status', NEW.status::text, 'link_path', '/akun/servis/' || NEW.id::text));
      END IF;
      IF NEW.estimate_status = 'proposed' AND (OLD.estimate_status IS DISTINCT FROM 'proposed' OR OLD.estimated_cost IS DISTINCT FROM NEW.estimated_cost) THEN
        PERFORM public.enqueue_user_email('service_estimate_proposed:' || NEW.id::text || ':' || COALESCE(NEW.estimated_cost::text, '0'), 'service_estimate_proposed', NEW.user_id,
          jsonb_build_object('ref_number', v_ref, 'entity_id', NEW.id, 'estimated_cost', NEW.estimated_cost, 'valid_until', NEW.estimate_valid_until, 'link_path', '/akun/servis/' || NEW.id::text));
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_ticket_events()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ticket public.service_tickets;
BEGIN
  BEGIN
    IF NEW.is_internal = true THEN RETURN NEW; END IF;
    IF COALESCE(NEW.event_type, '') NOT IN ('admin_reply', 'reply') THEN RETURN NEW; END IF;
    SELECT * INTO v_ticket FROM public.service_tickets WHERE id = NEW.ticket_id;
    IF NOT FOUND OR v_ticket.user_id IS NULL THEN RETURN NEW; END IF;
    IF NEW.created_by IS NOT DISTINCT FROM v_ticket.user_id THEN RETURN NEW; END IF;
    PERFORM public.enqueue_user_email('ticket_reply:' || NEW.id::text, 'ticket_reply', v_ticket.user_id,
      jsonb_build_object('ref_number', COALESCE(v_ticket.ticket_number, left(v_ticket.id::text, 8)), 'entity_id', v_ticket.id, 'link_path', '/akun/servis/' || v_ticket.id::text));
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_privacy_requests()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      PERFORM public.enqueue_user_email('privacy_request_received:' || NEW.id::text, 'privacy_request_received', NEW.user_id,
        jsonb_build_object('ref_number', left(NEW.id::text, 8), 'entity_id', NEW.id, 'request_type', NEW.type, 'link_path', '/akun/privasi'));
      PERFORM public.enqueue_staff_emails('privacy_request_staff:' || NEW.id::text, 'privacy_request_staff',
        jsonb_build_object('ref_number', left(NEW.id::text, 8), 'entity_id', NEW.id, 'request_type', NEW.type, 'link_path', '/admin/privasi'));
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.status IN ('done', 'rejected') AND OLD.status IS DISTINCT FROM NEW.status THEN
        PERFORM public.enqueue_user_email('privacy_request_handled:' || NEW.id::text || ':' || NEW.status, 'privacy_request_handled', NEW.user_id,
          jsonb_build_object('ref_number', left(NEW.id::text, 8), 'entity_id', NEW.id, 'status', NEW.status, 'link_path', '/akun/privasi'));
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_warranties()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  BEGIN
    IF NEW.user_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.user_id IS DISTINCT FROM NEW.user_id) THEN
      PERFORM public.enqueue_user_email('warranty_registered:' || NEW.id::text || ':' || NEW.user_id::text, 'warranty_registered', NEW.user_id,
        jsonb_build_object('ref_number', NEW.serial_number, 'entity_id', NEW.id, 'end_date', NEW.end_date, 'link_path', '/akun/garansi'));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_email_contact_messages()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  BEGIN
    PERFORM public.enqueue_staff_emails('contact_message_received_staff:' || NEW.id::text, 'contact_message_received_staff',
      jsonb_build_object('ref_number', left(NEW.id::text, 8), 'entity_id', NEW.id, 'subject', left(COALESCE(NEW.subject, ''), 80), 'link_path', '/admin/pesan'));
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END; $$;
