-- =============================================================================
-- Migration 0010: RFQ Workflow Hardening, rfq_events, Rate Limit & RPCs
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tambah kolom pendukung wizard RFQ pada tabel public.rfq
ALTER TABLE public.rfq
  ADD COLUMN IF NOT EXISTS contact_role text,
  ADD COLUMN IF NOT EXISTS company_npwp text,
  ADD COLUMN IF NOT EXISTS is_outside_jabodetabek boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Constraint panjang teks, durasi (1..1095 hari), dan quantity (1..1000)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_company_name_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_company_name_len_chk CHECK (char_length(company_name) <= 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_contact_name_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_contact_name_len_chk CHECK (char_length(contact_name) <= 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_contact_email_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_contact_email_len_chk CHECK (char_length(contact_email) <= 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_contact_phone_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_contact_phone_len_chk CHECK (char_length(contact_phone) <= 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_delivery_address_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_delivery_address_len_chk CHECK (char_length(delivery_address) <= 500);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_city_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_city_len_chk CHECK (char_length(city) <= 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_notes_len_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_notes_len_chk CHECK (notes IS NULL OR char_length(notes) <= 2000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_duration_range_chk') THEN
    ALTER TABLE public.rfq ADD CONSTRAINT rfq_duration_range_chk CHECK (duration_days >= 1 AND duration_days <= 1095);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfq_items_qty_range_chk') THEN
    ALTER TABLE public.rfq_items ADD CONSTRAINT rfq_items_qty_range_chk CHECK (quantity >= 1 AND quantity <= 1000);
  END IF;
END
$$;

-- 3. Tabel rfq_events (riwayat perubahan status RFQ)
CREATE TABLE IF NOT EXISTS public.rfq_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES public.rfq (id) ON DELETE CASCADE,
  from_status public.rfq_status,
  to_status public.rfq_status NOT NULL,
  note text,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rfq_events IS 'Log otomatis setiap perubahan status RFQ.';

CREATE INDEX IF NOT EXISTS idx_rfq_events_rfq_id ON public.rfq_events (rfq_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_rfq_events_created_by ON public.rfq_events (created_by);

ALTER TABLE public.rfq_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_events' AND policyname = 'rfq_events_select_own_or_admin') THEN
    CREATE POLICY rfq_events_select_own_or_admin ON public.rfq_events
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_events.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_events' AND policyname = 'rfq_events_insert_admin_only') THEN
    CREATE POLICY rfq_events_insert_admin_only ON public.rfq_events
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;
END
$$;

-- 4. Trigger batas jumlah item per RFQ (maksimal 30 item)
CREATE OR REPLACE FUNCTION public.enforce_rfq_items_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.rfq_items
  WHERE rfq_id = NEW.rfq_id;

  IF v_count >= 30 THEN
    RAISE EXCEPTION 'Maksimal 30 jenis unit dalam satu permintaan penawaran.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_rfq_items_limit() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_rfq_items_limit') THEN
    CREATE TRIGGER trg_enforce_rfq_items_limit
      BEFORE INSERT ON public.rfq_items
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_rfq_items_limit();
  END IF;
END
$$;

-- 5. Trigger batas laju: maksimal 5 RFQ baru per user per 24 jam
CREATE OR REPLACE FUNCTION public.enforce_rfq_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_recent_count integer;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.rfq
  WHERE user_id = NEW.user_id
    AND created_at >= (now() - interval '24 hours');

  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Batas pengajuan tercapai: maksimal 5 permintaan penawaran per 24 jam.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_rfq_rate_limit() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_rfq_rate_limit') THEN
    CREATE TRIGGER trg_enforce_rfq_rate_limit
      BEFORE INSERT ON public.rfq
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_rfq_rate_limit();
  END IF;
END
$$;

-- 6. Trigger pengaman mutasi kolom sensitif pada public.rfq
--    User biasa tidak boleh mengubah user_id, quoted_total, quote_valid_until,
--    atau mengubah status secara langsung (wajib lewat RPC cancel_rfq / respond_to_quote).
CREATE OR REPLACE FUNCTION public.guard_rfq_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_rpc_bypass text;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  v_rpc_bypass := current_setting('vcom.rfq_rpc_bypass', true);

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
      RAISE EXCEPTION 'Forbidden: user_id tidak valid' USING ERRCODE = '42501';
    END IF;
    IF NEW.status NOT IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status) THEN
      RAISE EXCEPTION 'Forbidden: status awal RFQ hanya boleh draft atau submitted' USING ERRCODE = '42501';
    END IF;
    IF NEW.quoted_total IS NOT NULL OR NEW.quote_valid_until IS NOT NULL THEN
      RAISE EXCEPTION 'Forbidden: nilai penawaran hanya boleh diisi oleh admin' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Forbidden: user_id tidak dapat diubah' USING ERRCODE = '42501';
    END IF;
    IF NEW.quoted_total IS DISTINCT FROM OLD.quoted_total
       OR NEW.quote_valid_until IS DISTINCT FROM OLD.quote_valid_until THEN
      RAISE EXCEPTION 'Forbidden: nilai penawaran hanya boleh diubah oleh admin' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND COALESCE(v_rpc_bypass, '') <> 'on' THEN
      RAISE EXCEPTION 'Forbidden: status RFQ hanya dapat diubah melalui alur resmi' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_rfq_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_guard_rfq_mutation') THEN
    CREATE TRIGGER trg_guard_rfq_mutation
      BEFORE INSERT OR UPDATE ON public.rfq
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_rfq_mutation();
  END IF;
END
$$;

-- 7. Trigger otomatis mencatat perubahan status ke public.rfq_events
CREATE OR REPLACE FUNCTION public.log_rfq_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_note text;
BEGIN
  v_note := NULLIF(trim(COALESCE(current_setting('vcom.rfq_event_note', true), '')), '');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.rfq_events (rfq_id, from_status, to_status, note, created_by)
    VALUES (
      NEW.id,
      NULL,
      NEW.status,
      COALESCE(v_note, 'Permintaan penawaran dibuat'),
      COALESCE((SELECT auth.uid()), NEW.user_id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.rfq_events (rfq_id, from_status, to_status, note, created_by)
    VALUES (
      NEW.id,
      OLD.status,
      NEW.status,
      v_note,
      (SELECT auth.uid())
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_rfq_status_event() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_log_rfq_status_event') THEN
    CREATE TRIGGER trg_log_rfq_status_event
      AFTER INSERT OR UPDATE OF status ON public.rfq
      FOR EACH ROW
      EXECUTE FUNCTION public.log_rfq_status_event();
  END IF;
END
$$;

-- 8. Perketat RLS policies pada public.rfq dan public.rfq_items
DROP POLICY IF EXISTS rfq_insert_own_or_admin ON public.rfq;
CREATE POLICY rfq_insert_own_or_admin ON public.rfq
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = (SELECT auth.uid())
      AND status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
      AND quoted_total IS NULL
      AND quote_valid_until IS NULL
    )
  );

DROP POLICY IF EXISTS rfq_update_own_or_admin ON public.rfq;
CREATE POLICY rfq_update_admin_only ON public.rfq
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- User hanya boleh melampirkan dokumen pada RFQ miliknya yang masih submitted/draft (tanpa mengubah status/harga)
CREATE POLICY rfq_update_own_documents_submitted ON public.rfq
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
    AND quoted_total IS NULL
    AND quote_valid_until IS NULL
  );

DROP POLICY IF EXISTS rfq_delete_own_or_admin ON public.rfq;
CREATE POLICY rfq_delete_admin_only ON public.rfq
  FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS rfq_items_insert_own_or_admin ON public.rfq_items;
CREATE POLICY rfq_items_insert_own_or_admin ON public.rfq_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      unit_price_quoted IS NULL
      AND EXISTS (
        SELECT 1 FROM public.rfq r
        WHERE r.id = rfq_items.rfq_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status IN ('draft'::public.rfq_status, 'submitted'::public.rfq_status)
      )
    )
  );

DROP POLICY IF EXISTS rfq_items_update_own_or_admin ON public.rfq_items;
CREATE POLICY rfq_items_update_admin_only ON public.rfq_items
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS rfq_items_delete_own_or_admin ON public.rfq_items;
CREATE POLICY rfq_items_delete_admin_only ON public.rfq_items
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 9. RPC cancel_rfq(p_rfq_id, p_note)
CREATE OR REPLACE FUNCTION public.cancel_rfq(
  p_rfq_id uuid,
  p_note text DEFAULT NULL
)
RETURNS public.rfq
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_rfq public.rfq;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_rfq
  FROM public.rfq
  WHERE id = p_rfq_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'RFQ tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_rfq.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke RFQ ini' USING ERRCODE = '42501';
  END IF;

  IF v_rfq.status NOT IN ('submitted'::public.rfq_status, 'quoted'::public.rfq_status) THEN
    RAISE EXCEPTION 'RFQ tidak dapat dibatalkan dari status %', v_rfq.status USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  PERFORM set_config(
    'vcom.rfq_event_note',
    COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), 'Dibatalkan oleh pemohon'),
    true
  );

  UPDATE public.rfq
  SET status = 'cancelled'::public.rfq_status
  WHERE id = p_rfq_id
  RETURNING * INTO v_rfq;

  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_event_note', '', true);

  RETURN v_rfq;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_rfq(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_rfq(uuid, text) TO authenticated;

-- 10. RPC respond_to_quote(p_rfq_id, p_accept, p_note)
CREATE OR REPLACE FUNCTION public.respond_to_quote(
  p_rfq_id uuid,
  p_accept boolean,
  p_note text DEFAULT NULL
)
RETURNS public.rfq
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_rfq public.rfq;
  v_next_status public.rfq_status;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_rfq
  FROM public.rfq
  WHERE id = p_rfq_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'RFQ tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_rfq.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke RFQ ini' USING ERRCODE = '42501';
  END IF;

  IF v_rfq.status <> 'quoted'::public.rfq_status THEN
    RAISE EXCEPTION 'Penawaran hanya dapat ditanggapi saat status quoted (saat ini: %)', v_rfq.status USING ERRCODE = 'P0001';
  END IF;

  IF v_rfq.quote_valid_until IS NOT NULL AND v_rfq.quote_valid_until < CURRENT_DATE THEN
    RAISE EXCEPTION 'Penawaran telah kedaluwarsa sejak %', v_rfq.quote_valid_until USING ERRCODE = 'P0001';
  END IF;

  v_next_status := CASE
    WHEN p_accept THEN 'accepted'::public.rfq_status
    ELSE 'rejected'::public.rfq_status
  END;

  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  PERFORM set_config(
    'vcom.rfq_event_note',
    COALESCE(
      NULLIF(trim(COALESCE(p_note, '')), ''),
      CASE WHEN p_accept THEN 'Penawaran diterima oleh pemohon' ELSE 'Penawaran ditolak oleh pemohon' END
    ),
    true
  );

  UPDATE public.rfq
  SET status = v_next_status
  WHERE id = p_rfq_id
  RETURNING * INTO v_rfq;

  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_event_note', '', true);

  RETURN v_rfq;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_quote(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_quote(uuid, boolean, text) TO authenticated;
