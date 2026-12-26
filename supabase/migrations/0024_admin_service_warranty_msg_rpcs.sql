-- =============================================================================
-- Migration 0024: Phase 9C RPCs — Servis, Garansi, Pesan Kontak
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_set_ticket_status(
  p_ticket_id uuid,
  p_to_status public.ticket_status,
  p_note text DEFAULT NULL
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tk public.service_tickets;
  v_updated public.service_tickets;
  v_allowed boolean := false;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tk FROM public.service_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF v_tk.id IS NULL THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_tk.status = 'open' AND p_to_status IN ('diagnosing', 'cancelled') THEN
    v_allowed := true;
  ELSIF v_tk.status = 'diagnosing' AND p_to_status IN ('waiting_parts', 'repairing', 'done', 'cancelled') THEN
    v_allowed := true;
  ELSIF v_tk.status = 'waiting_parts' AND p_to_status IN ('repairing', 'diagnosing', 'cancelled') THEN
    v_allowed := true;
  ELSIF v_tk.status = 'repairing' AND p_to_status IN ('done', 'waiting_parts') THEN
    v_allowed := true;
  ELSIF v_tk.status = 'done' AND p_to_status = 'closed' THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Transisi status tiket tidak sah: % -> %', v_tk.status, p_to_status USING ERRCODE = '22023';
  END IF;

  IF p_to_status = 'repairing' AND v_tk.estimate_status = 'proposed' THEN
    RAISE EXCEPTION 'Tidak dapat memindahkan ke repairing sebelum pelanggan menyetujui estimasi biaya.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.ticket_event_note', COALESCE(NULLIF(trim(p_note), ''), format('Status diubah menjadi %s', p_to_status::text)), true);

  UPDATE public.service_tickets
  SET status = p_to_status,
      diagnosis_summary = CASE
        WHEN p_to_status IN ('waiting_parts', 'repairing', 'done') AND NULLIF(trim(p_note), '') IS NOT NULL AND diagnosis_summary IS NULL
        THEN trim(p_note)
        ELSE diagnosis_summary
      END,
      updated_at = now()
  WHERE id = p_ticket_id
  RETURNING * INTO v_updated;

  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);
  PERFORM set_config('vcom.ticket_event_note', '', true);

  PERFORM public.log_admin_action(
    'service.status',
    'service_ticket',
    v_updated.id::text,
    format('Status tiket %s: %s -> %s', v_updated.ticket_number, v_tk.status, p_to_status),
    jsonb_build_object('status', v_tk.status),
    jsonb_build_object('status', v_updated.status, 'note', NULLIF(trim(p_note), ''))
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reply_ticket(
  p_ticket_id uuid,
  p_message text,
  p_is_internal boolean DEFAULT false
)
RETURNS public.ticket_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tk public.service_tickets;
  v_msg text;
  v_evt public.ticket_events;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_msg := trim(COALESCE(p_message, ''));
  IF char_length(v_msg) < 1 OR char_length(v_msg) > 2000 THEN
    RAISE EXCEPTION 'Pesan balasan harus antara 1 sampai 2000 karakter.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_tk FROM public.service_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF v_tk.id IS NULL THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;
  IF v_tk.status IN ('closed', 'cancelled') THEN
    RAISE EXCEPTION 'Tidak dapat membalas tiket yang sudah ditutup atau dibatalkan.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, is_internal, created_by)
  VALUES (
    p_ticket_id,
    v_tk.status,
    CASE WHEN COALESCE(p_is_internal, false) THEN 'internal_note' ELSE 'admin_reply' END,
    v_msg,
    COALESCE(p_is_internal, false),
    (SELECT auth.uid())
  )
  RETURNING * INTO v_evt;

  PERFORM public.log_admin_action(
    CASE WHEN COALESCE(p_is_internal, false) THEN 'service.internal_note' ELSE 'service.reply' END,
    'service_ticket',
    v_tk.id::text,
    format('%s pada tiket %s', CASE WHEN COALESCE(p_is_internal, false) THEN 'Catatan internal' ELSE 'Balasan pelanggan' END, v_tk.ticket_number),
    NULL,
    jsonb_build_object('event_id', v_evt.id, 'is_internal', v_evt.is_internal)
  );

  RETURN v_evt;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_propose_estimate(
  p_ticket_id uuid,
  p_amount numeric,
  p_note text DEFAULT NULL,
  p_valid_until date DEFAULT NULL
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tk public.service_tickets;
  v_updated public.service_tickets;
  v_today date;
  v_valid date;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount < 0 THEN
    RAISE EXCEPTION 'Estimasi biaya harus >= 0.' USING ERRCODE = '22023';
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_valid := COALESCE(p_valid_until, v_today + 7);
  IF v_valid < v_today OR v_valid > (v_today + 90) THEN
    RAISE EXCEPTION 'Masa berlaku estimasi harus antara hari ini sampai 90 hari ke depan.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_tk FROM public.service_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF v_tk.id IS NULL THEN
    RAISE EXCEPTION 'Tiket servis tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;
  IF v_tk.status NOT IN ('diagnosing', 'waiting_parts') THEN
    RAISE EXCEPTION 'Estimasi hanya dapat diajukan saat status diagnosing atau waiting_parts.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  UPDATE public.service_tickets
  SET estimated_cost = round(p_amount, 2),
      estimate_note = NULLIF(trim(p_note), ''),
      estimate_status = 'proposed',
      estimate_valid_until = v_valid,
      updated_at = now()
  WHERE id = p_ticket_id
  RETURNING * INTO v_updated;
  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);

  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, is_internal, created_by)
  VALUES (
    p_ticket_id,
    v_updated.status,
    'estimate_proposed',
    format('Estimasi biaya Rp %s (berlaku s.d. %s)%s', to_char(v_updated.estimated_cost, 'FM999,999,999'), to_char(v_valid, 'DD/MM/YYYY'),
      CASE WHEN v_updated.estimate_note IS NOT NULL THEN ': ' || v_updated.estimate_note ELSE '' END),
    false,
    (SELECT auth.uid())
  );

  PERFORM public.log_admin_action(
    'service.estimate_propose',
    'service_ticket',
    v_updated.id::text,
    format('Estimasi biaya tiket %s: Rp %s', v_updated.ticket_number, v_updated.estimated_cost),
    jsonb_build_object('estimated_cost', v_tk.estimated_cost, 'estimate_status', v_tk.estimate_status),
    jsonb_build_object('estimated_cost', v_updated.estimated_cost, 'estimate_status', 'proposed', 'estimate_valid_until', v_valid)
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_service_estimate(
  p_ticket_id uuid,
  p_approve boolean
)
RETURNS public.service_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_tk public.service_tickets;
  v_updated public.service_tickets;
  v_today date;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tk FROM public.service_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF v_tk.id IS NULL OR v_tk.user_id <> v_uid THEN
    RAISE EXCEPTION 'Tiket tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;
  IF v_tk.estimate_status <> 'proposed' THEN
    RAISE EXCEPTION 'Tidak ada estimasi biaya aktif untuk dijawab.' USING ERRCODE = '22023';
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  IF v_tk.estimate_valid_until IS NOT NULL AND v_tk.estimate_valid_until < v_today THEN
    RAISE EXCEPTION 'Masa berlaku estimasi biaya sudah berakhir.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  UPDATE public.service_tickets
  SET estimate_status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
      updated_at = now()
  WHERE id = p_ticket_id
  RETURNING * INTO v_updated;
  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);

  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, is_internal, created_by)
  VALUES (
    p_ticket_id,
    v_updated.status,
    'estimate_response',
    CASE WHEN p_approve THEN 'Pelanggan menyetujui estimasi biaya.' ELSE 'Pelanggan menolak estimasi biaya.' END,
    false,
    v_uid
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_register_order_warranties(
  p_order_id uuid,
  p_units jsonb
)
RETURNS SETOF public.warranties
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ord public.orders;
  v_default_months integer;
  v_start_date date;
  v_elem jsonb;
  v_item public.order_items;
  v_serial text;
  v_months integer;
  v_end_date date;
  v_existing_cnt integer;
  v_created_ids uuid[] := ARRAY[]::uuid[];
  v_w public.warranties;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  IF p_units IS NULL OR jsonb_typeof(p_units) <> 'array' OR jsonb_array_length(p_units) = 0 THEN
    RAISE EXCEPTION 'Daftar unit garansi tidak boleh kosong.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_ord FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF v_ord.id IS NULL THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;
  IF v_ord.status <> 'delivered' THEN
    RAISE EXCEPTION 'Registrasi garansi hanya dapat dilakukan untuk pesanan berstatus delivered.' USING ERRCODE = '22023';
  END IF;

  SELECT NULLIF(value ->> 'default_months', '')::integer
  INTO v_default_months
  FROM public.app_settings
  WHERE key = 'warranty_config';

  v_start_date := COALESCE((v_ord.delivered_at AT TIME ZONE 'Asia/Jakarta')::date, (now() AT TIME ZONE 'Asia/Jakarta')::date);

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_units)
  LOOP
    SELECT * INTO v_item
    FROM public.order_items
    WHERE id = (v_elem ->> 'order_item_id')::uuid AND order_id = p_order_id;
    IF v_item.id IS NULL THEN
      RAISE EXCEPTION 'Item pesanan tidak ditemukan pada pesanan ini.' USING ERRCODE = '22023';
    END IF;

    v_serial := upper(trim(COALESCE(v_elem ->> 'serial_number', '')));
    IF v_serial !~ '^[A-Za-z0-9-]{5,40}$' THEN
      RAISE EXCEPTION 'Format nomor seri tidak valid (%): harus 5-40 karakter alfanumerik/strip.', v_serial USING ERRCODE = '22023';
    END IF;

    v_months := COALESCE(NULLIF(v_elem ->> 'months', '')::integer, v_default_months);
    IF v_months IS NULL OR v_months < 1 OR v_months > 120 THEN
      RAISE EXCEPTION 'Masa garansi belum ditentukan. Isi durasi bulan per unit atau atur warranty_config.default_months di Pengaturan.' USING ERRCODE = '22023';
    END IF;

    SELECT count(*) INTO v_existing_cnt
    FROM public.warranties
    WHERE order_id = p_order_id AND product_id = v_item.product_id;
    IF (v_existing_cnt + 1) > v_item.qty THEN
      RAISE EXCEPTION 'Jumlah nomor seri melebihi kuantitas item pesanan (%).', v_item.name_snapshot USING ERRCODE = '22023';
    END IF;

    IF EXISTS (SELECT 1 FROM public.warranties WHERE upper(serial_number) = v_serial) THEN
      RAISE EXCEPTION 'Nomor seri % sudah terdaftar di sistem.', v_serial USING ERRCODE = '23505';
    END IF;

    v_end_date := (v_start_date + make_interval(months => v_months))::date;

    INSERT INTO public.warranties (user_id, product_id, order_id, serial_number, start_date, end_date, status)
    VALUES (v_ord.user_id, v_item.product_id, p_order_id, v_serial, v_start_date, v_end_date, 'active')
    RETURNING * INTO v_w;

    v_created_ids := array_append(v_created_ids, v_w.id);
  END LOOP;

  PERFORM public.log_admin_action(
    'warranty.register_order',
    'order',
    p_order_id::text,
    format('Mendaftarkan %s unit garansi untuk pesanan %s', cardinality(v_created_ids), v_ord.order_number),
    NULL,
    jsonb_build_object('count', cardinality(v_created_ids), 'warranty_ids', v_created_ids)
  );

  RETURN QUERY SELECT * FROM public.warranties WHERE id = ANY(v_created_ids) ORDER BY created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_warranty_status(
  p_warranty_id uuid,
  p_status text,
  p_reason text
)
RETURNS public.warranties
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before public.warranties;
  v_after public.warranties;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('active', 'expired', 'claimed', 'void') THEN
    RAISE EXCEPTION 'Status garansi tidak valid: %', p_status USING ERRCODE = '22023';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Alasan perubahan status garansi wajib diisi (minimal 3 karakter).' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_before FROM public.warranties WHERE id = p_warranty_id FOR UPDATE;
  IF v_before.id IS NULL THEN
    RAISE EXCEPTION 'Garansi tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.warranties
  SET status = p_status, updated_at = now()
  WHERE id = p_warranty_id
  RETURNING * INTO v_after;

  PERFORM public.log_admin_action(
    'warranty.status', 'warranty', v_after.id::text,
    format('Status garansi %s: %s -> %s', v_after.serial_number, v_before.status, p_status),
    jsonb_build_object('status', v_before.status),
    jsonb_build_object('status', v_after.status, 'reason', trim(p_reason))
  );

  RETURN v_after;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_extend_warranty(
  p_warranty_id uuid,
  p_new_end_date date,
  p_reason text
)
RETURNS public.warranties
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before public.warranties;
  v_after public.warranties;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Alasan perpanjangan garansi wajib diisi (minimal 3 karakter).' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_before FROM public.warranties WHERE id = p_warranty_id FOR UPDATE;
  IF v_before.id IS NULL THEN
    RAISE EXCEPTION 'Garansi tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;
  IF p_new_end_date IS NULL OR p_new_end_date <= v_before.end_date THEN
    RAISE EXCEPTION 'Tanggal akhir baru harus lebih besar dari tanggal akhir saat ini (%).', v_before.end_date USING ERRCODE = '22023';
  END IF;

  UPDATE public.warranties
  SET end_date = p_new_end_date,
      status = CASE WHEN status = 'expired' THEN 'active' ELSE status END,
      updated_at = now()
  WHERE id = p_warranty_id
  RETURNING * INTO v_after;

  PERFORM public.log_admin_action(
    'warranty.extend', 'warranty', v_after.id::text,
    format('Perpanjangan garansi %s: %s -> %s', v_after.serial_number, v_before.end_date, p_new_end_date),
    jsonb_build_object('end_date', v_before.end_date, 'status', v_before.status),
    jsonb_build_object('end_date', v_after.end_date, 'status', v_after.status, 'reason', trim(p_reason))
  );

  RETURN v_after;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_message_status(
  p_id uuid,
  p_status text
)
RETURNS public.contact_messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before public.contact_messages;
  v_after public.contact_messages;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('new', 'read', 'archived', 'spam') THEN
    RAISE EXCEPTION 'Status pesan tidak valid: %', p_status USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_before FROM public.contact_messages WHERE id = p_id FOR UPDATE;
  IF v_before.id IS NULL THEN
    RAISE EXCEPTION 'Pesan kontak tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.contact_messages SET status = p_status WHERE id = p_id RETURNING * INTO v_after;

  PERFORM public.log_admin_action(
    'contact_message.status', 'contact_message', v_after.id::text,
    format('Status pesan kontak %s -> %s', v_before.status, p_status),
    jsonb_build_object('status', v_before.status),
    jsonb_build_object('status', v_after.status)
  );

  RETURN v_after;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_ticket_status(uuid, public.ticket_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_ticket_status(uuid, public.ticket_status, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_reply_ticket(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reply_ticket(uuid, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_propose_estimate(uuid, numeric, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_propose_estimate(uuid, numeric, text, date) TO authenticated;
REVOKE ALL ON FUNCTION public.respond_service_estimate(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_service_estimate(uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_register_order_warranties(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_register_order_warranties(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_warranty_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_warranty_status(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_extend_warranty(uuid, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_extend_warranty(uuid, date, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_message_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_message_status(uuid, text) TO authenticated;
