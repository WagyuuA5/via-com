-- =============================================================================
-- Migration 0023: Phase 9C Admin Operations — Schema, Constraints, Policies & Storage
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. ticket_events: is_internal + perluas event_type & panjang note + update policy pelanggan
ALTER TABLE public.ticket_events
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false;

ALTER TABLE public.ticket_events
  DROP CONSTRAINT IF EXISTS ticket_events_event_type_chk;
ALTER TABLE public.ticket_events
  ADD CONSTRAINT ticket_events_event_type_chk
  CHECK (event_type IN ('status_change', 'customer_note', 'system', 'admin_reply', 'internal_note', 'estimate_proposed', 'estimate_response'));

ALTER TABLE public.ticket_events
  DROP CONSTRAINT IF EXISTS ticket_events_note_len_chk;
ALTER TABLE public.ticket_events
  ADD CONSTRAINT ticket_events_note_len_chk
  CHECK (char_length(trim(note)) BETWEEN 1 AND 2000);

-- Pelanggan HANYA boleh melihat peristiwa non-internal; admin melihat semua
ALTER POLICY ticket_events_select_own_or_admin ON public.ticket_events
  TO authenticated
  USING (
    public.is_admin()
    OR (
      is_internal = false
      AND EXISTS (
        SELECT 1
        FROM public.service_tickets st
        WHERE st.id = ticket_events.ticket_id
          AND st.user_id = (SELECT auth.uid())
      )
    )
  );

-- 2. service_tickets: kolom estimasi biaya & diagnosis
ALTER TABLE public.service_tickets
  ADD COLUMN IF NOT EXISTS estimated_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS estimate_note text,
  ADD COLUMN IF NOT EXISTS estimate_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS estimate_valid_until date,
  ADD COLUMN IF NOT EXISTS diagnosis_summary text;

ALTER TABLE public.service_tickets
  DROP CONSTRAINT IF EXISTS service_tickets_estimate_status_chk;
ALTER TABLE public.service_tickets
  ADD CONSTRAINT service_tickets_estimate_status_chk
  CHECK (estimate_status IN ('none', 'proposed', 'approved', 'declined'));

ALTER TABLE public.service_tickets
  DROP CONSTRAINT IF EXISTS service_tickets_estimated_cost_chk;
ALTER TABLE public.service_tickets
  ADD CONSTRAINT service_tickets_estimated_cost_chk
  CHECK (estimated_cost IS NULL OR estimated_cost >= 0);

-- 3. contact_messages: tambah status 'spam'
ALTER TABLE public.contact_messages
  DROP CONSTRAINT IF EXISTS contact_messages_status_check;
ALTER TABLE public.contact_messages
  ADD CONSTRAINT contact_messages_status_check
  CHECK (status IN ('new', 'read', 'archived', 'spam'));

-- 4. internal_notes: tambah entity_type 'user'
ALTER TABLE public.internal_notes
  DROP CONSTRAINT IF EXISTS internal_notes_entity_type_check;
ALTER TABLE public.internal_notes
  ADD CONSTRAINT internal_notes_entity_type_check
  CHECK (entity_type IN ('rfq', 'order', 'service_ticket', 'warranty', 'contact_message', 'privacy_request', 'user'));

-- 5. profiles: tanda anonimisasi
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS anonymized_at timestamptz;

-- 6. app_settings: tambah kunci warranty_config (is_public = false)
ALTER TABLE public.app_settings
  DROP CONSTRAINT IF EXISTS app_settings_allowed_keys_chk;
ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_allowed_keys_chk
  CHECK (key IN (
    'admin_mfa_required',
    'low_stock_threshold',
    'company_profile',
    'trust_metrics',
    'delivery_schedule',
    'rfq_quote_validity_days',
    'commerce_settings',
    'warranty_config'
  ));

INSERT INTO public.app_settings (key, value, is_public)
VALUES (
  'warranty_config',
  jsonb_build_object('default_months', NULL, 'terms_url', '/kebijakan-retur-garansi'),
  false
)
ON CONFLICT (key) DO NOTHING;

-- Perbarui admin_set_setting (signature SAMA) agar menerima warranty_config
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
  v_actor uuid;
  v_before public.app_settings;
  v_after public.app_settings;
  v_aal text;
  v_is_public boolean;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  v_actor := (SELECT auth.uid());

  IF p_key NOT IN (
    'admin_mfa_required', 'low_stock_threshold', 'company_profile', 'trust_metrics',
    'delivery_schedule', 'rfq_quote_validity_days', 'commerce_settings', 'warranty_config'
  ) THEN
    RAISE EXCEPTION 'Kunci pengaturan tidak diizinkan: %', p_key USING ERRCODE = '22023';
  END IF;

  IF p_key = 'admin_mfa_required' THEN
    IF jsonb_typeof(p_value) <> 'boolean' THEN
      RAISE EXCEPTION 'admin_mfa_required harus bernilai boolean' USING ERRCODE = '22023';
    END IF;
    v_aal := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', 'aal1');
    IF p_value = 'true'::jsonb AND v_aal <> 'aal2' THEN
      RAISE EXCEPTION 'Aktivasi wajib MFA harus dilakukan dari sesi yang sudah terverifikasi TOTP (aal2).'
        USING ERRCODE = '42501';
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

REVOKE ALL ON FUNCTION public.admin_set_setting(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_setting(text, jsonb) TO authenticated;

-- 7. Storage bucket blog-images (publik baca, admin tulis/hapus, maks 5MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-images',
  'blog-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_public_read') THEN
    CREATE POLICY blog_images_public_read ON storage.objects
      FOR SELECT TO anon, authenticated
      USING (bucket_id = 'blog-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_admin_insert') THEN
    CREATE POLICY blog_images_admin_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'blog-images' AND public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_admin_update') THEN
    CREATE POLICY blog_images_admin_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'blog-images' AND public.is_admin())
      WITH CHECK (bucket_id = 'blog-images' AND public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_admin_delete') THEN
    CREATE POLICY blog_images_admin_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'blog-images' AND public.is_admin());
  END IF;
END $$;

-- 8. Indeks tambahan untuk laporan & filter 9C
CREATE INDEX IF NOT EXISTS idx_orders_created_paid
  ON public.orders (created_at DESC)
  WHERE payment_status = 'paid';

CREATE INDEX IF NOT EXISTS idx_warranties_end_date_active
  ON public.warranties (end_date ASC)
  WHERE status = 'active';
