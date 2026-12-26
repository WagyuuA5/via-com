-- =============================================================================
-- Migration 0013: Service Tickets & Warranty Workflow, Rate Limits & Hardening
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tambah nilai 'cancelled' ke enum public.ticket_status & buat enum kategori masalah
ALTER TYPE public.ticket_status ADD VALUE IF NOT EXISTS 'cancelled';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'service_issue_category') THEN
    CREATE TYPE public.service_issue_category AS ENUM (
      'tidak_menyala',
      'layar',
      'baterai_pengisian',
      'kinerja_lambat',
      'keyboard_touchpad',
      'jaringan',
      'kerusakan_fisik',
      'lainnya'
    );
  END IF;
END
$$;

-- 2. Perluas kolom public.service_tickets & constraint validasi
ALTER TABLE public.service_tickets
  ADD COLUMN IF NOT EXISTS ticket_type text NOT NULL DEFAULT 'service',
  ADD COLUMN IF NOT EXISTS warranty_id uuid REFERENCES public.warranties (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rfq_id uuid REFERENCES public.rfq (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category public.service_issue_category NOT NULL DEFAULT 'lainnya',
  ADD COLUMN IF NOT EXISTS model text,
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS address_id uuid REFERENCES public.addresses (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pickup_method text NOT NULL DEFAULT 'antar_sendiri',
  ADD COLUMN IF NOT EXISTS preferred_date date,
  ADD COLUMN IF NOT EXISTS photos text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS warranty_status_at_submission text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_tickets_type_chk') THEN
    ALTER TABLE public.service_tickets
      ADD CONSTRAINT service_tickets_type_chk
      CHECK (ticket_type IN ('service', 'warranty_claim'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_tickets_pickup_method_chk') THEN
    ALTER TABLE public.service_tickets
      ADD CONSTRAINT service_tickets_pickup_method_chk
      CHECK (pickup_method IN ('antar_sendiri', 'jemput'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_tickets_issue_desc_len_chk') THEN
    ALTER TABLE public.service_tickets
      ADD CONSTRAINT service_tickets_issue_desc_len_chk
      CHECK (char_length(trim(issue_description)) BETWEEN 20 AND 2000);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_tickets_serial_fmt_chk') THEN
    ALTER TABLE public.service_tickets
      ADD CONSTRAINT service_tickets_serial_fmt_chk
      CHECK (serial_number IS NULL OR serial_number ~ '^[A-Za-z0-9-]{5,40}$');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_tickets_photos_max_chk') THEN
    ALTER TABLE public.service_tickets
      ADD CONSTRAINT service_tickets_photos_max_chk
      CHECK (coalesce(array_length(photos, 1), 0) <= 4);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_service_tickets_user_created ON public.service_tickets (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_tickets_warranty_id ON public.service_tickets (warranty_id);
CREATE INDEX IF NOT EXISTS idx_service_tickets_rfq_id ON public.service_tickets (rfq_id);
CREATE INDEX IF NOT EXISTS idx_service_tickets_address_id ON public.service_tickets (address_id);

-- 3. Perluas public.ticket_events dengan tipe event (status_change | customer_note | system)
ALTER TABLE public.ticket_events
  ADD COLUMN IF NOT EXISTS event_type text NOT NULL DEFAULT 'status_change';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_events_event_type_chk') THEN
    ALTER TABLE public.ticket_events
      ADD CONSTRAINT ticket_events_event_type_chk
      CHECK (event_type IN ('status_change', 'customer_note', 'system'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_events_note_len_chk') THEN
    ALTER TABLE public.ticket_events
      ADD CONSTRAINT ticket_events_note_len_chk
      CHECK (char_length(trim(note)) BETWEEN 1 AND 1000);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_ticket_events_ticket_created ON public.ticket_events (ticket_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ticket_events_created_by ON public.ticket_events (created_by);

-- 4. Trigger pencatat status otomatis ke public.ticket_events
CREATE OR REPLACE FUNCTION public.log_ticket_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_note text;
BEGIN
  v_note := NULLIF(trim(COALESCE(current_setting('vcom.ticket_event_note', true), '')), '');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ticket_events (ticket_id, status, event_type, note, created_by)
    VALUES (
      NEW.id,
      NEW.status,
      'status_change',
      COALESCE(
        v_note,
        CASE
          WHEN NEW.ticket_type = 'warranty_claim' THEN 'Tiket klaim garansi dibuat dan menunggu pengecekan tim'
          ELSE 'Tiket servis dibuat dan menunggu penjadwalan diagnosis'
        END
      ),
      COALESCE((SELECT auth.uid()), NEW.user_id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.ticket_events (ticket_id, status, event_type, note, created_by)
    VALUES (
      NEW.id,
      NEW.status,
      'status_change',
      COALESCE(v_note, format('Status tiket diperbarui menjadi %s', NEW.status::text)),
      (SELECT auth.uid())
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_ticket_status_event() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_log_ticket_status_event') THEN
    CREATE TRIGGER trg_log_ticket_status_event
      AFTER INSERT OR UPDATE OF status ON public.service_tickets
      FOR EACH ROW
      EXECUTE FUNCTION public.log_ticket_status_event();
  END IF;
END
$$;

-- 5. Trigger guard: blokir mutasi langsung non-admin pada service_tickets
CREATE OR REPLACE FUNCTION public.guard_ticket_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_rpc_bypass text;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_rpc_bypass := current_setting('vcom.ticket_rpc_bypass', true);
  IF COALESCE(v_rpc_bypass, '') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  RAISE EXCEPTION 'Forbidden: perubahan tiket servis hanya dapat dilakukan melalui alur resmi'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.guard_ticket_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_guard_ticket_mutation') THEN
    CREATE TRIGGER trg_guard_ticket_mutation
      BEFORE INSERT OR UPDATE OR DELETE ON public.service_tickets
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_ticket_mutation();
  END IF;
END
$$;

-- 6. Hardening RLS: tulis langsung service_tickets & ticket_events hanya untuk admin
ALTER POLICY service_tickets_insert_own_or_admin ON public.service_tickets
  TO authenticated
  WITH CHECK (public.is_admin());

ALTER POLICY service_tickets_update_own_or_admin ON public.service_tickets
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

ALTER POLICY ticket_events_insert_own_or_admin ON public.ticket_events
  TO authenticated
  WITH CHECK (public.is_admin());

ALTER POLICY warranties_select_own_or_admin ON public.warranties
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = warranties.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

-- 7. RPC create_service_ticket(...)
CREATE OR REPLACE FUNCTION public.create_service_ticket(
  p_ticket_type text,
  p_device_type text,
  p_brand text,
  p_model text DEFAULT NULL,
  p_serial_number text DEFAULT NULL,
  p_category public.service_issue_category DEFAULT 'lainnya',
  p_issue_description text DEFAULT '',
  p_contact_name text DEFAULT '',
  p_contact_phone text DEFAULT '',
  p_pickup_method text DEFAULT 'antar_sendiri',
  p_address_id uuid DEFAULT NULL,
  p_preferred_date date DEFAULT NULL,
  p_warranty_id uuid DEFAULT NULL,
  p_rfq_id uuid DEFAULT NULL
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_today date;
  v_open_count integer;
  v_recent_count integer;
  v_clean_serial text;
  v_warranty public.warranties;
  v_warranty_status text := NULL;
  v_rfq public.rfq;
  v_addr public.addresses;
  v_zone_exists boolean;
  v_ticket public.service_tickets;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;

  -- Batas laju: maks 5 tiket 'open' sekaligus & maks 10 tiket baru per 24 jam
  SELECT count(*) INTO v_open_count
  FROM public.service_tickets
  WHERE user_id = v_uid AND status = 'open'::public.ticket_status;

  IF v_open_count >= 5 THEN
    RAISE EXCEPTION 'Anda memiliki maksimal 5 tiket servis aktif (open) sekaligus.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.service_tickets
  WHERE user_id = v_uid AND created_at >= (now() - interval '24 hours');

  IF v_recent_count >= 10 THEN
    RAISE EXCEPTION 'Batas pengajuan tercapai: maksimal 10 tiket servis baru dalam 24 jam.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Validasi dasar isian
  IF p_ticket_type NOT IN ('service', 'warranty_claim') THEN
    RAISE EXCEPTION 'Tipe tiket tidak valid.' USING ERRCODE = 'P0001';
  END IF;

  IF p_device_type IS NULL OR char_length(trim(p_device_type)) < 2 OR char_length(trim(p_device_type)) > 60 THEN
    RAISE EXCEPTION 'Jenis perangkat wajib diisi (2–60 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_brand IS NULL OR char_length(trim(p_brand)) < 2 OR char_length(trim(p_brand)) > 80 THEN
    RAISE EXCEPTION 'Merek perangkat wajib diisi (2–80 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_model IS NOT NULL AND char_length(trim(p_model)) > 120 THEN
    RAISE EXCEPTION 'Model perangkat maksimal 120 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF p_issue_description IS NULL OR char_length(trim(p_issue_description)) < 20 OR char_length(trim(p_issue_description)) > 2000 THEN
    RAISE EXCEPTION 'Deskripsi kendala wajib diisi antara 20 hingga 2000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF p_contact_name IS NULL OR char_length(trim(p_contact_name)) < 2 OR char_length(trim(p_contact_name)) > 120 THEN
    RAISE EXCEPTION 'Nama kontak wajib diisi (2–120 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_contact_phone IS NULL OR char_length(trim(p_contact_phone)) < 8 OR char_length(trim(p_contact_phone)) > 30 THEN
    RAISE EXCEPTION 'Nomor telepon kontak wajib diisi (8–30 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_pickup_method NOT IN ('antar_sendiri', 'jemput') THEN
    RAISE EXCEPTION 'Metode penyerahan perangkat tidak valid.' USING ERRCODE = 'P0001';
  END IF;

  v_clean_serial := NULLIF(upper(trim(COALESCE(p_serial_number, ''))), '');
  IF v_clean_serial IS NOT NULL AND v_clean_serial !~ '^[A-Za-z0-9-]{5,40}$' THEN
    RAISE EXCEPTION 'Format nomor seri hanya boleh huruf, angka, dan tanda hubung (5–40 karakter).' USING ERRCODE = 'P0001';
  END IF;

  -- Validasi garansi bila tipe klaim garansi
  IF p_ticket_type = 'warranty_claim' THEN
    IF p_warranty_id IS NULL THEN
      RAISE EXCEPTION 'Klaim garansi wajib memilih garansi aktif milik Anda.' USING ERRCODE = 'P0001';
    END IF;

    SELECT w.* INTO v_warranty
    FROM public.warranties w
    WHERE w.id = p_warranty_id
      AND (
        w.user_id = v_uid
        OR EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = w.order_id AND o.user_id = v_uid
        )
      );

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Garansi tidak ditemukan atau bukan milik akun Anda.' USING ERRCODE = '42501';
    END IF;

    IF v_warranty.status <> 'active' OR v_warranty.end_date < v_today THEN
      RAISE EXCEPTION 'Garansi sudah berakhir atau tidak aktif. Silakan ajukan tiket servis reguler.' USING ERRCODE = 'P0001';
    END IF;

    v_warranty_status := 'active';
    IF v_clean_serial IS NULL THEN
      v_clean_serial := upper(trim(v_warranty.serial_number));
    END IF;
  ELSIF p_warranty_id IS NOT NULL THEN
    -- Tiket servis biasa tidak boleh menautkan warranty_id sembarangan
    RAISE EXCEPTION 'Garansi hanya dapat ditautkan pada tiket bertipe klaim garansi.' USING ERRCODE = 'P0001';
  END IF;

  -- Validasi RFQ unit sewa korporat (opsional)
  IF p_rfq_id IS NOT NULL THEN
    SELECT * INTO v_rfq
    FROM public.rfq
    WHERE id = p_rfq_id AND user_id = v_uid;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referensi penawaran sewa (RFQ) tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
    END IF;

    IF v_rfq.status <> 'accepted'::public.rfq_status THEN
      RAISE EXCEPTION 'Hanya penawaran sewa berstatus diterima (accepted) yang dapat ditautkan ke tiket servis.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Validasi alamat & jangkauan bila metode jemput
  IF p_pickup_method = 'jemput' THEN
    IF p_address_id IS NULL THEN
      RAISE EXCEPTION 'Alamat penjemputan wajib dipilih untuk metode jemput.' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_addr
    FROM public.addresses
    WHERE id = p_address_id AND user_id = v_uid;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Alamat penjemputan tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.delivery_zones dz
      WHERE lower(trim(dz.city)) = lower(trim(v_addr.city))
        AND dz.is_active = true
    ) INTO v_zone_exists;

    IF NOT v_zone_exists THEN
      RAISE EXCEPTION 'Area penjemputan (%) berada di luar jangkauan Jabodetabek aktif.', v_addr.city
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Validasi tanggal preferensi (opsional)
  IF p_preferred_date IS NOT NULL THEN
    IF p_preferred_date < (v_today + 1) OR p_preferred_date > (v_today + 30) THEN
      RAISE EXCEPTION 'Tanggal preferensi harus antara H+1 hingga 30 hari ke depan.' USING ERRCODE = 'P0001';
    END IF;

    IF EXTRACT(DOW FROM p_preferred_date) = 0 THEN
      RAISE EXCEPTION 'Layanan tidak beroperasi pada hari Minggu. Pilih Senin–Sabtu.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);

  INSERT INTO public.service_tickets (
    user_id,
    ticket_type,
    warranty_id,
    rfq_id,
    device_type,
    brand,
    model,
    serial_number,
    category,
    issue_description,
    contact_name,
    contact_phone,
    pickup_method,
    address_id,
    preferred_date,
    warranty_status_at_submission,
    status
  )
  VALUES (
    v_uid,
    p_ticket_type,
    p_warranty_id,
    p_rfq_id,
    trim(p_device_type),
    trim(p_brand),
    NULLIF(trim(COALESCE(p_model, '')), ''),
    v_clean_serial,
    p_category,
    trim(p_issue_description),
    trim(p_contact_name),
    trim(p_contact_phone),
    p_pickup_method,
    CASE WHEN p_pickup_method = 'jemput' THEN p_address_id ELSE NULL END,
    p_preferred_date,
    v_warranty_status,
    'open'::public.ticket_status
  )
  RETURNING * INTO v_ticket;

  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.create_service_ticket(text, text, text, text, text, public.service_issue_category, text, text, text, text, uuid, date, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_service_ticket(text, text, text, text, text, public.service_issue_category, text, text, text, text, uuid, date, uuid, uuid) TO authenticated;

-- 8. RPC add_ticket_photos(p_ticket_id, p_paths)
CREATE OR REPLACE FUNCTION public.add_ticket_photos(
  p_ticket_id uuid,
  p_paths text[]
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_ticket public.service_tickets;
  v_expected_prefix text;
  v_path text;
  v_merged text[];
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  IF p_paths IS NULL OR coalesce(array_length(p_paths, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Minimal 1 path foto diperlukan.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_ticket
  FROM public.service_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke tiket ini.' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status IN ('done'::public.ticket_status, 'closed'::public.ticket_status, 'cancelled'::public.ticket_status) THEN
    RAISE EXCEPTION 'Foto tidak dapat ditambahkan pada tiket yang sudah selesai atau ditutup.' USING ERRCODE = 'P0001';
  END IF;

  v_expected_prefix := v_uid::text || '/' || p_ticket_id::text || '/';

  FOREACH v_path IN ARRAY p_paths LOOP
    IF v_path IS NULL OR position('..' in v_path) > 0 OR left(v_path, char_length(v_expected_prefix)) <> v_expected_prefix THEN
      RAISE EXCEPTION 'Path foto tidak valid.' USING ERRCODE = '42501';
    END IF;
  END LOOP;

  SELECT ARRAY(
    SELECT DISTINCT elem
    FROM unnest(COALESCE(v_ticket.photos, '{}') || p_paths) AS elem
  ) INTO v_merged;

  IF coalesce(array_length(v_merged, 1), 0) > 4 THEN
    RAISE EXCEPTION 'Maksimal 4 foto per tiket servis.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);

  UPDATE public.service_tickets
  SET photos = v_merged
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.add_ticket_photos(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_ticket_photos(uuid, text[]) TO authenticated;

-- 9. RPC add_ticket_note(p_ticket_id, p_note)
CREATE OR REPLACE FUNCTION public.add_ticket_note(
  p_ticket_id uuid,
  p_note text
)
RETURNS public.ticket_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_ticket public.service_tickets;
  v_note_count integer;
  v_clean_note text;
  v_event public.ticket_events;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  v_clean_note := trim(COALESCE(p_note, ''));
  IF char_length(v_clean_note) < 1 OR char_length(v_clean_note) > 1000 THEN
    RAISE EXCEPTION 'Catatan wajib diisi (1–1000 karakter).' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_ticket
  FROM public.service_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke tiket ini.' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status IN ('closed'::public.ticket_status, 'cancelled'::public.ticket_status) THEN
    RAISE EXCEPTION 'Catatan tidak dapat ditambahkan pada tiket yang sudah ditutup atau dibatalkan.' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_note_count
  FROM public.ticket_events
  WHERE ticket_id = p_ticket_id AND event_type = 'customer_note';

  IF v_note_count >= 20 THEN
    RAISE EXCEPTION 'Batas maksimal 20 catatan pelanggan per tiket telah tercapai.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, created_by)
  VALUES (p_ticket_id, v_ticket.status, 'customer_note', v_clean_note, v_uid)
  RETURNING * INTO v_event;

  RETURN v_event;
END;
$$;

REVOKE ALL ON FUNCTION public.add_ticket_note(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_ticket_note(uuid, text) TO authenticated;

-- 10. RPC cancel_service_ticket(p_ticket_id, p_note)
CREATE OR REPLACE FUNCTION public.cancel_service_ticket(
  p_ticket_id uuid,
  p_note text DEFAULT NULL
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_ticket public.service_tickets;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.service_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke tiket ini.' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status <> 'open'::public.ticket_status THEN
    RAISE EXCEPTION 'Hanya tiket berstatus open yang dapat dibatalkan.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  PERFORM set_config(
    'vcom.ticket_event_note',
    COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), 'Dibatalkan oleh pelanggan'),
    true
  );

  UPDATE public.service_tickets
  SET status = 'cancelled'::public.ticket_status
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);
  PERFORM set_config('vcom.ticket_event_note', '', true);

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_service_ticket(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_service_ticket(uuid, text) TO authenticated;

-- 11. Tabel rate-limit lookup garansi & pembersihan berkala
CREATE TABLE IF NOT EXISTS public.warranty_lookup_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.warranty_lookup_attempts IS 'Log rate-limit pengecekan garansi publik (10/hash/10m, 300/global/10m). Tanpa akses klien langsung.';

CREATE INDEX IF NOT EXISTS idx_warranty_lookup_hash_created
  ON public.warranty_lookup_attempts (client_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_warranty_lookup_created
  ON public.warranty_lookup_attempts (created_at DESC);

ALTER TABLE public.warranty_lookup_attempts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cleanup_old_warranty_lookups()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.warranty_lookup_attempts
  WHERE created_at < (now() - interval '1 hour');
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_warranty_lookups() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vcom_cleanup_warranty_lookups') THEN
        PERFORM cron.schedule(
          'vcom_cleanup_warranty_lookups',
          '*/15 * * * *',
          'SELECT public.cleanup_old_warranty_lookups();'
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_cron cleanup_old_warranty_lookups dilewati: %', SQLERRM;
    END;
  END IF;
END
$$;

-- Cabut akses fungsi cek garansi 1-argumen lama agar tidak dapat dipanggil langsung
REVOKE ALL ON FUNCTION public.check_warranty_by_serial(text) FROM PUBLIC, anon, authenticated;

-- 12. RPC baru check_warranty_by_serial(p_serial, p_client_hash)
CREATE OR REPLACE FUNCTION public.check_warranty_by_serial(
  p_serial text,
  p_client_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hash text;
  v_hash_count integer;
  v_global_count integer;
  v_clean_serial text;
  v_today date;
  v_warranty record;
  v_is_valid boolean;
  v_effective_status text;
BEGIN
  v_hash := left(COALESCE(NULLIF(trim(p_client_hash), ''), 'anon_default'), 128);

  SELECT count(*) INTO v_hash_count
  FROM public.warranty_lookup_attempts
  WHERE client_hash = v_hash
    AND created_at >= (now() - interval '10 minutes');

  SELECT count(*) INTO v_global_count
  FROM public.warranty_lookup_attempts
  WHERE created_at >= (now() - interval '10 minutes');

  IF v_hash_count >= 10 OR v_global_count >= 300 THEN
    RETURN jsonb_build_object(
      'rate_limited', true,
      'found', false,
      'is_valid', false,
      'status', NULL,
      'end_date', NULL
    );
  END IF;

  INSERT INTO public.warranty_lookup_attempts (client_hash)
  VALUES (v_hash);

  v_clean_serial := upper(trim(COALESCE(p_serial, '')));

  -- Respons untuk format salah dan tidak ditemukan dibuat identik agar tidak membocorkan informasi
  IF v_clean_serial !~ '^[A-Z0-9-]{5,40}$' THEN
    RETURN jsonb_build_object(
      'rate_limited', false,
      'found', false,
      'is_valid', false,
      'status', NULL,
      'end_date', NULL
    );
  END IF;

  SELECT status, end_date
  INTO v_warranty
  FROM public.warranties
  WHERE upper(trim(serial_number)) = v_clean_serial
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'rate_limited', false,
      'found', false,
      'is_valid', false,
      'status', NULL,
      'end_date', NULL
    );
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_is_valid := (v_warranty.status = 'active' AND v_warranty.end_date >= v_today);
  v_effective_status := CASE WHEN v_is_valid THEN 'active' ELSE 'expired' END;

  RETURN jsonb_build_object(
    'rate_limited', false,
    'found', true,
    'is_valid', v_is_valid,
    'status', v_effective_status,
    'end_date', v_warranty.end_date
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_warranty_by_serial(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_warranty_by_serial(text, text) TO anon, authenticated;

-- 13. RPC link_warranty_to_account(p_serial, p_order_number)
CREATE OR REPLACE FUNCTION public.link_warranty_to_account(
  p_serial text,
  p_order_number text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_clean_serial text;
  v_clean_order text;
  v_order public.orders;
  v_warranty public.warranties;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  v_clean_serial := upper(trim(COALESCE(p_serial, '')));
  v_clean_order := upper(trim(COALESCE(p_order_number, '')));

  IF v_clean_serial !~ '^[A-Z0-9-]{5,40}$' OR char_length(v_clean_order) < 5 THEN
    RAISE EXCEPTION 'Nomor seri atau nomor pesanan tidak cocok, atau pesanan belum selesai diantar.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE upper(trim(order_number)) = v_clean_order
    AND user_id = v_uid
    AND status = 'delivered'::public.order_status
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nomor seri atau nomor pesanan tidak cocok, atau pesanan belum selesai diantar.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_warranty
  FROM public.warranties
  WHERE upper(trim(serial_number)) = v_clean_serial
    AND order_id = v_order.id
    AND (user_id IS NULL OR user_id = v_uid)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nomor seri atau nomor pesanan tidak cocok, atau pesanan belum selesai diantar.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.warranties
  SET user_id = v_uid
  WHERE id = v_warranty.id;

  RETURN jsonb_build_object(
    'success', true,
    'warranty_id', v_warranty.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.link_warranty_to_account(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_warranty_to_account(text, text) TO authenticated;

-- 14. Ketatkan bucket privat service-photos (maks 5 MB, hanya JPG/PNG/WEBP)
UPDATE storage.buckets
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'service-photos';
