-- =============================================================================
-- Migration 0022: Fase 9B RPCs — RFQ Quote/Status/Expire & Order Verify/Ship/
--                 Cancel/Refund/ConfirmDelivery
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. RPC admin_quote_rfq
--    Satuan unit_price_quoted = harga sewa per unit per hari (IDR/unit/hari).
--    quoted_total dihitung DI SERVER = SUM(ROUND(unit_price_quoted * quantity * duration_days, 0)) + SUM(adjustments.amount).
CREATE OR REPLACE FUNCTION public.admin_quote_rfq(
  p_rfq_id uuid,
  p_items jsonb,
  p_adjustments jsonb DEFAULT '[]'::jsonb,
  p_valid_until date DEFAULT NULL,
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
  v_rfq_item record;
  v_price numeric(14, 2);
  v_line_total numeric(14, 2);
  v_items_subtotal numeric(14, 2) := 0;
  v_adj record;
  v_adj_total numeric(14, 2) := 0;
  v_quoted_total numeric(14, 2);
  v_default_days integer := 14;
  v_today date;
  v_valid_until date;
  v_next_version integer;
  v_items_snapshot jsonb := '[]'::jsonb;
  v_adj_clean jsonb := '[]'::jsonb;
  v_event_id uuid;
  v_note_clean text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());

  SELECT * INTO v_rfq FROM public.rfq WHERE id = p_rfq_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'RFQ tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_rfq.status NOT IN ('submitted'::public.rfq_status, 'negotiating'::public.rfq_status) THEN
    RAISE EXCEPTION 'Penawaran hanya dapat dibuat dari status submitted atau negotiating (saat ini: %).', v_rfq.status
      USING ERRCODE = 'P0001';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Daftar harga item penawaran wajib berupa array JSON.' USING ERRCODE = 'P0001';
  END IF;

  -- Ambil default validity days dari app_settings
  SELECT COALESCE((value #>> '{}')::integer, 14)
  INTO v_default_days
  FROM public.app_settings
  WHERE key = 'rfq_quote_validity_days';

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_valid_until := COALESCE(p_valid_until, v_today + v_default_days);

  IF v_valid_until < v_today OR v_valid_until > (v_today + 90) THEN
    RAISE EXCEPTION 'Masa berlaku penawaran harus antara hari ini (%) hingga 90 hari ke depan (%).', v_today, v_today + 90
      USING ERRCODE = 'P0001';
  END IF;

  -- Validasi seluruh rfq_items milik RFQ ini harus terisi unit_price_quoted > 0
  FOR v_rfq_item IN
    SELECT ri.id, ri.product_id, ri.quantity, p.name AS product_name
    FROM public.rfq_items ri
    JOIN public.products p ON p.id = ri.product_id
    WHERE ri.rfq_id = p_rfq_id
    ORDER BY ri.created_at ASC
  LOOP
    SELECT (elem ->> 'unit_price_quoted')::numeric(14, 2)
    INTO v_price
    FROM jsonb_array_elements(p_items) AS elem
    WHERE (elem ->> 'rfq_item_id')::uuid = v_rfq_item.id
    LIMIT 1;

    IF v_price IS NULL OR v_price <= 0 THEN
      RAISE EXCEPTION 'Harga sewa per unit/hari untuk "%" wajib lebih besar dari 0.', v_rfq_item.product_name
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.rfq_items
    SET unit_price_quoted = v_price,
        updated_at = now()
    WHERE id = v_rfq_item.id;

    v_line_total := ROUND(v_price * v_rfq_item.quantity * v_rfq.duration_days, 0);
    v_items_subtotal := v_items_subtotal + v_line_total;

    v_items_snapshot := v_items_snapshot || jsonb_build_object(
      'rfq_item_id', v_rfq_item.id,
      'product_id', v_rfq_item.product_id,
      'product_name', v_rfq_item.product_name,
      'quantity', v_rfq_item.quantity,
      'duration_days', v_rfq.duration_days,
      'unit_price_quoted', v_price,
      'line_total', v_line_total
    );
  END LOOP;

  IF jsonb_array_length(v_items_snapshot) = 0 THEN
    RAISE EXCEPTION 'RFQ tidak memiliki item untuk diberi penawaran.' USING ERRCODE = 'P0001';
  END IF;

  -- Validasi penyesuaian (diskon negatif / biaya tambahan positif)
  IF p_adjustments IS NOT NULL THEN
    IF jsonb_typeof(p_adjustments) <> 'array' THEN
      RAISE EXCEPTION 'Penyesuaian penawaran harus berupa array JSON.' USING ERRCODE = 'P0001';
    END IF;
    IF jsonb_array_length(p_adjustments) > 10 THEN
      RAISE EXCEPTION 'Maksimal 10 baris penyesuaian dalam satu penawaran.' USING ERRCODE = 'P0001';
    END IF;

    FOR v_adj IN
      SELECT
        trim(COALESCE(elem ->> 'reason', '')) AS reason,
        ROUND(COALESCE((elem ->> 'amount')::numeric(14, 2), 0), 0) AS amount
      FROM jsonb_array_elements(p_adjustments) AS elem
    LOOP
      IF char_length(v_adj.reason) < 3 OR char_length(v_adj.reason) > 200 THEN
        RAISE EXCEPTION 'Setiap penyesuaian (diskon/biaya tambahan) wajib memiliki alasan 3–200 karakter.'
          USING ERRCODE = 'P0001';
      END IF;
      IF v_adj.amount = 0 THEN
        RAISE EXCEPTION 'Nominal penyesuaian tidak boleh 0.' USING ERRCODE = 'P0001';
      END IF;
      v_adj_total := v_adj_total + v_adj.amount;
      v_adj_clean := v_adj_clean || jsonb_build_object('reason', v_adj.reason, 'amount', v_adj.amount);
    END LOOP;
  END IF;

  IF ABS(v_adj_total) > v_items_subtotal THEN
    RAISE EXCEPTION 'Total penyesuaian melebihi batas wajar (maksimal sebesar subtotal item).'
      USING ERRCODE = 'P0001';
  END IF;

  v_quoted_total := v_items_subtotal + v_adj_total;
  IF v_quoted_total <= 0 THEN
    RAISE EXCEPTION 'Total penawaran akhir harus lebih besar dari 0.' USING ERRCODE = 'P0001';
  END IF;

  v_next_version := COALESCE(v_rfq.quote_version, 0) + 1;
  v_note_clean := COALESCE(
    NULLIF(trim(COALESCE(p_note, '')), ''),
    format('Penawaran v%s dikirim (berlaku s.d. %s)', v_next_version, v_valid_until)
  );

  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.rfq_event_note', v_note_clean, true);

  UPDATE public.rfq
  SET status = 'quoted'::public.rfq_status,
      quoted_total = v_quoted_total,
      quote_valid_until = v_valid_until,
      quote_version = v_next_version,
      updated_at = now()
  WHERE id = p_rfq_id
  RETURNING * INTO v_rfq;

  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_event_note', '', true);

  -- Simpan snapshot penawaran ke rfq_events terbaru yang dibuat oleh trigger
  SELECT id INTO v_event_id
  FROM public.rfq_events
  WHERE rfq_id = p_rfq_id AND to_status = 'quoted'::public.rfq_status
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_event_id IS NOT NULL THEN
    UPDATE public.rfq_events
    SET metadata = jsonb_build_object(
      'version', v_next_version,
      'items', v_items_snapshot,
      'items_subtotal', v_items_subtotal,
      'adjustments', v_adj_clean,
      'adjustments_total', v_adj_total,
      'quoted_total', v_quoted_total,
      'valid_until', v_valid_until
    )
    WHERE id = v_event_id;
  END IF;

  PERFORM public.log_admin_action(
    'rfq_quoted',
    'rfq',
    v_rfq.id::text,
    format('Mengirim penawaran %s v%s (total Rp %s)', v_rfq.rfq_number, v_next_version, v_quoted_total),
    NULL,
    jsonb_build_object('rfq_number', v_rfq.rfq_number, 'version', v_next_version, 'quoted_total', v_quoted_total, 'valid_until', v_valid_until)
  );

  RETURN v_rfq;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_quote_rfq(uuid, jsonb, jsonb, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_quote_rfq(uuid, jsonb, jsonb, date, text) TO authenticated;

-- 2. RPC admin_set_rfq_status
CREATE OR REPLACE FUNCTION public.admin_set_rfq_status(
  p_rfq_id uuid,
  p_to_status public.rfq_status,
  p_note text DEFAULT NULL
)
RETURNS public.rfq
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rfq public.rfq;
  v_prev_status public.rfq_status;
  v_allowed boolean := false;
  v_clean_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_rfq FROM public.rfq WHERE id = p_rfq_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'RFQ tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  v_prev_status := v_rfq.status;

  IF v_prev_status = 'submitted'::public.rfq_status AND p_to_status IN ('rejected'::public.rfq_status, 'cancelled'::public.rfq_status) THEN
    v_allowed := true;
  ELSIF v_prev_status = 'quoted'::public.rfq_status AND p_to_status IN ('negotiating'::public.rfq_status, 'cancelled'::public.rfq_status, 'expired'::public.rfq_status) THEN
    v_allowed := true;
  ELSIF v_prev_status = 'negotiating'::public.rfq_status AND p_to_status IN ('rejected'::public.rfq_status, 'cancelled'::public.rfq_status) THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Transisi status RFQ dari % ke % tidak diizinkan.', v_prev_status, p_to_status
      USING ERRCODE = 'P0001';
  END IF;

  v_clean_note := NULLIF(trim(COALESCE(p_note, '')), '');
  IF p_to_status IN ('rejected'::public.rfq_status, 'cancelled'::public.rfq_status) AND (v_clean_note IS NULL OR char_length(v_clean_note) < 3) THEN
    RAISE EXCEPTION 'Alasan penolakan atau pembatalan wajib diisi minimal 3 karakter.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.rfq_event_note', COALESCE(v_clean_note, format('Status RFQ diubah admin menjadi %s', p_to_status)), true);

  UPDATE public.rfq
  SET status = p_to_status,
      updated_at = now()
  WHERE id = p_rfq_id
  RETURNING * INTO v_rfq;

  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_event_note', '', true);

  PERFORM public.log_admin_action(
    'rfq_status_changed',
    'rfq',
    v_rfq.id::text,
    format('Mengubah status RFQ %s: %s -> %s', v_rfq.rfq_number, v_prev_status, p_to_status),
    jsonb_build_object('status', v_prev_status),
    jsonb_build_object('status', p_to_status)
  );

  RETURN v_rfq;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_rfq_status(uuid, public.rfq_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_rfq_status(uuid, public.rfq_status, text) TO authenticated;

-- 3. Job expire_stale_quotes() + pg_cron tiap jam
CREATE OR REPLACE FUNCTION public.expire_stale_quotes()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rfq record;
  v_cnt integer := 0;
  v_today date;
BEGIN
  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;

  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.rfq_event_note', 'Penawaran kedaluwarsa otomatis melewati masa berlaku', true);

  FOR v_rfq IN
    SELECT id
    FROM public.rfq
    WHERE status = 'quoted'::public.rfq_status
      AND quote_valid_until IS NOT NULL
      AND quote_valid_until < v_today
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.rfq
    SET status = 'expired'::public.rfq_status,
        updated_at = now()
    WHERE id = v_rfq.id;
    v_cnt := v_cnt + 1;
  END LOOP;

  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_event_note', '', true);

  RETURN v_cnt;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_stale_quotes() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vcom_expire_stale_quotes') THEN
        PERFORM cron.schedule(
          'vcom_expire_stale_quotes',
          '0 * * * *',
          'SELECT public.expire_stale_quotes();'
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_cron vcom_expire_stale_quotes dilewati: %', SQLERRM;
    END;
  END IF;
END
$$;

-- 4. Perbarui submit_payment_proof (SIGNATURE SAMA) agar mengizinkan unggah ulang saat failed
CREATE OR REPLACE FUNCTION public.submit_payment_proof(
  p_order_id uuid,
  p_path text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_expected_prefix text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke pesanan ini.' USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending'::public.order_status
     OR v_order.payment_status NOT IN ('unpaid', 'proof_submitted', 'failed') THEN
    RAISE EXCEPTION 'Bukti transfer hanya dapat diunggah untuk pesanan berstatus pending.' USING ERRCODE = 'P0001';
  END IF;

  IF v_order.expires_at IS NOT NULL AND v_order.expires_at <= now() THEN
    RAISE EXCEPTION 'Batas waktu pembayaran telah berakhir.' USING ERRCODE = 'P0001';
  END IF;

  v_expected_prefix := v_uid::text || '/' || p_order_id::text || '/';
  IF p_path IS NULL OR position('..' in p_path) > 0 OR left(p_path, char_length(v_expected_prefix)) <> v_expected_prefix THEN
    RAISE EXCEPTION 'Path dokumen bukti transfer tidak valid.' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', 'Pelanggan mengunggah bukti transfer pembayaran', true);

  UPDATE public.orders
  SET payment_proof_path = p_path,
      payment_status = 'proof_submitted'
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$$;

-- 5. RPC admin_verify_payment
--    Aturan jumlah: saat approve, p_received_amount wajib diisi; harus sama dengan order.total.
--    Jika berbeda: jumlah < total selalu ditolak; jumlah > total ditolak KECUALI p_note (>= 5 karakter) menjelaskan selisih lebih bayar.
CREATE OR REPLACE FUNCTION public.admin_verify_payment(
  p_order_id uuid,
  p_approve boolean,
  p_received_amount numeric DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_clean_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());
  v_clean_note := NULLIF(trim(COALESCE(p_note, '')), '');

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status <> 'pending'::public.order_status OR v_order.payment_status <> 'proof_submitted' THEN
    RAISE EXCEPTION 'Pembayaran hanya dapat diverifikasi saat status pending dan bukti telah diunggah (saat ini: %, %).',
      v_order.status, v_order.payment_status USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);

  IF p_approve THEN
    IF p_received_amount IS NULL OR p_received_amount <= 0 THEN
      RAISE EXCEPTION 'Jumlah pembayaran diterima wajib diisi.' USING ERRCODE = 'P0001';
    END IF;
    IF p_received_amount < v_order.total THEN
      RAISE EXCEPTION 'Jumlah diterima (Rp %) kurang dari total tagihan (Rp %). Tolak pembayaran agar pelanggan mengunggah bukti pelunasan.',
        p_received_amount, v_order.total USING ERRCODE = 'P0001';
    END IF;
    IF p_received_amount > v_order.total AND (v_clean_note IS NULL OR char_length(v_clean_note) < 5) THEN
      RAISE EXCEPTION 'Jumlah diterima melebihi total tagihan; isi catatan penjelasan minimal 5 karakter.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM set_config(
      'vcom.order_event_note',
      COALESCE(v_clean_note, format('Pembayaran diverifikasi admin (diterima Rp %s)', p_received_amount)),
      true
    );

    UPDATE public.orders
    SET payment_status = 'paid',
        status = 'processing'::public.order_status,
        paid_amount = ROUND(p_received_amount, 2),
        paid_at = now(),
        verified_by = v_uid
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    PERFORM public.log_admin_action(
      'order_payment_approved',
      'order',
      v_order.id::text,
      format('Menyetujui pembayaran pesanan %s (Rp %s)', v_order.order_number, v_order.paid_amount),
      jsonb_build_object('status', 'pending', 'payment_status', 'proof_submitted'),
      jsonb_build_object('status', 'processing', 'payment_status', 'paid', 'paid_amount', v_order.paid_amount)
    );
  ELSE
    IF v_clean_note IS NULL OR char_length(v_clean_note) < 3 THEN
      RAISE EXCEPTION 'Alasan penolakan pembayaran wajib diisi minimal 3 karakter.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM set_config('vcom.order_event_note', 'Bukti pembayaran ditolak: ' || v_clean_note, true);

    UPDATE public.orders
    SET payment_status = 'failed',
        verified_by = v_uid
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    -- Trigger orders_events hanya berjalan saat status berubah; catat manual jika status tetap pending
    INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
    VALUES (v_order.id, 'pending'::public.order_status, 'pending'::public.order_status, 'Bukti pembayaran ditolak: ' || v_clean_note, v_uid);

    PERFORM public.log_admin_action(
      'order_payment_rejected',
      'order',
      v_order.id::text,
      format('Menolak bukti pembayaran pesanan %s', v_order.order_number),
      jsonb_build_object('payment_status', 'proof_submitted'),
      jsonb_build_object('payment_status', 'failed')
    );
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_verify_payment(uuid, boolean, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_verify_payment(uuid, boolean, numeric, text) TO authenticated;

-- 6. RPC admin_update_order_status (processing -> shipped -> delivered)
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id uuid,
  p_to_status public.order_status,
  p_note text DEFAULT NULL,
  p_courier text DEFAULT NULL,
  p_tracking text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_prev public.order_status;
  v_courier text;
  v_tracking text;
  v_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  v_prev := v_order.status;
  v_courier := NULLIF(trim(COALESCE(p_courier, '')), '');
  v_tracking := NULLIF(trim(COALESCE(p_tracking, '')), '');
  v_note := NULLIF(trim(COALESCE(p_note, '')), '');

  IF v_prev = 'processing'::public.order_status AND p_to_status = 'shipped'::public.order_status THEN
    IF v_courier IS NULL THEN
      RAISE EXCEPTION 'Nama kurir wajib diisi saat mengirim pesanan (isi "Kurir Internal" bila memakai armada V-com).' USING ERRCODE = 'P0001';
    END IF;
    IF lower(v_courier) <> 'kurir internal' AND v_tracking IS NULL THEN
      RAISE EXCEPTION 'Nomor resi pengiriman wajib diisi untuk kurir eksternal.' USING ERRCODE = 'P0001';
    END IF;
    IF lower(v_courier) = 'kurir internal' AND v_tracking IS NULL AND v_note IS NULL THEN
      RAISE EXCEPTION 'Catatan pengantaran wajib diisi bila menggunakan Kurir Internal tanpa nomor resi.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
    PERFORM set_config(
      'vcom.order_event_note',
      COALESCE(v_note, format('Pesanan dikirim via %s%s', v_courier, CASE WHEN v_tracking IS NOT NULL THEN ' (' || v_tracking || ')' ELSE '' END)),
      true
    );

    UPDATE public.orders
    SET status = 'shipped'::public.order_status,
        courier_name = v_courier,
        tracking_number = v_tracking,
        shipped_at = now()
    WHERE id = p_order_id
    RETURNING * INTO v_order;

  ELSIF v_prev = 'shipped'::public.order_status AND p_to_status = 'delivered'::public.order_status THEN
    PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
    PERFORM set_config('vcom.order_event_note', COALESCE(v_note, 'Pesanan telah diterima oleh pelanggan'), true);

    UPDATE public.orders
    SET status = 'delivered'::public.order_status,
        delivered_at = now()
    WHERE id = p_order_id
    RETURNING * INTO v_order;
  ELSE
    RAISE EXCEPTION 'Transisi status pesanan dari % ke % tidak diizinkan.', v_prev, p_to_status USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  PERFORM public.log_admin_action(
    'order_status_updated',
    'order',
    v_order.id::text,
    format('Mengubah status pesanan %s: %s -> %s', v_order.order_number, v_prev, p_to_status),
    jsonb_build_object('status', v_prev),
    jsonb_build_object('status', p_to_status, 'courier_name', v_order.courier_name, 'tracking_number', v_order.tracking_number)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_order_status(uuid, public.order_status, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(uuid, public.order_status, text, text, text) TO authenticated;

-- 7. RPC admin_cancel_order & admin_mark_refunded
CREATE OR REPLACE FUNCTION public.admin_cancel_order(
  p_order_id uuid,
  p_reason text,
  p_refund boolean DEFAULT false
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_prev public.order_status;
  v_clean_reason text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());
  v_clean_reason := trim(COALESCE(p_reason, ''));
  IF char_length(v_clean_reason) < 3 THEN
    RAISE EXCEPTION 'Alasan pembatalan wajib diisi minimal 3 karakter.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  v_prev := v_order.status;
  IF v_prev NOT IN ('pending'::public.order_status, 'paid'::public.order_status, 'processing'::public.order_status) THEN
    RAISE EXCEPTION 'Pesanan berstatus % tidak dapat dibatalkan.', v_prev USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.products p
  SET stock_sale = p.stock_sale + oi.qty
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id AND oi.product_id = p.id;

  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  SELECT oi.product_id, 'sale', oi.qty, 'admin_cancel:' || v_order.order_number, v_uid
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id AND oi.product_id IS NOT NULL;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config(
    'vcom.order_event_note',
    format('Dibatalkan admin: %s%s', v_clean_reason, CASE WHEN v_order.payment_status = 'paid' AND p_refund THEN ' (menunggu proses refund)' ELSE '' END),
    true
  );

  UPDATE public.orders
  SET status = 'cancelled'::public.order_status
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  PERFORM public.log_admin_action(
    'order_cancelled_by_admin',
    'order',
    v_order.id::text,
    format('Membatalkan pesanan %s (%s)', v_order.order_number, v_clean_reason),
    jsonb_build_object('status', v_prev, 'payment_status', v_order.payment_status),
    jsonb_build_object('status', 'cancelled', 'refund_requested', p_refund)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_cancel_order(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_cancel_order(uuid, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_mark_refunded(
  p_order_id uuid,
  p_amount numeric,
  p_note text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_clean_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());
  v_clean_note := trim(COALESCE(p_note, ''));
  IF char_length(v_clean_note) < 3 THEN
    RAISE EXCEPTION 'Catatan pengembalian dana wajib diisi minimal 3 karakter.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status <> 'cancelled'::public.order_status OR v_order.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Refund hanya dapat ditandai pada pesanan yang dibatalkan dengan status pembayaran paid (saat ini: %, %).',
      v_order.status, v_order.payment_status USING ERRCODE = 'P0001';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > COALESCE(v_order.paid_amount, v_order.total) THEN
    RAISE EXCEPTION 'Nominal refund harus lebih dari 0 dan tidak melebihi jumlah dibayar.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);

  UPDATE public.orders
  SET payment_status = 'refunded'
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
  VALUES (
    v_order.id,
    v_order.status,
    v_order.status,
    format('Pengembalian dana (refund) Rp %s dicatat admin: %s', ROUND(p_amount, 0), v_clean_note),
    v_uid
  );

  PERFORM set_config('vcom.order_rpc_bypass', '', true);

  PERFORM public.log_admin_action(
    'order_marked_refunded',
    'order',
    v_order.id::text,
    format('Mencatat refund pesanan %s sebesar Rp %s', v_order.order_number, ROUND(p_amount, 0)),
    jsonb_build_object('payment_status', 'paid'),
    jsonb_build_object('payment_status', 'refunded', 'refund_amount', ROUND(p_amount, 2))
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_mark_refunded(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_refunded(uuid, numeric, text) TO authenticated;

-- 8. RPC admin_confirm_delivery
CREATE OR REPLACE FUNCTION public.admin_confirm_delivery(
  p_order_id uuid,
  p_date date,
  p_window text,
  p_note text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_sched jsonb;
  v_today date;
  v_max_advance integer := 30;
  v_isodow integer;
  v_window_label text;
  v_clean_note text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());
  v_clean_note := NULLIF(trim(COALESCE(p_note, '')), '');

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status NOT IN ('processing'::public.order_status, 'shipped'::public.order_status) THEN
    RAISE EXCEPTION 'Jadwal pengantaran hanya dapat dikonfirmasi saat pesanan berstatus processing atau shipped (saat ini: %).',
      v_order.status USING ERRCODE = 'P0001';
  END IF;

  IF p_date IS NULL THEN
    RAISE EXCEPTION 'Tanggal pengantaran wajib diisi.' USING ERRCODE = 'P0001';
  END IF;

  SELECT value INTO v_sched FROM public.app_settings WHERE key = 'delivery_schedule';
  v_max_advance := COALESCE((v_sched ->> 'max_advance_days')::integer, 30);

  SELECT w ->> 'label'
  INTO v_window_label
  FROM jsonb_array_elements(COALESCE(v_sched -> 'windows', '[]'::jsonb)) AS w
  WHERE w ->> 'key' = p_window
  LIMIT 1;

  IF v_window_label IS NULL THEN
    IF p_window IN ('pagi', 'siang', 'sore') AND (v_sched IS NULL OR jsonb_array_length(COALESCE(v_sched -> 'windows', '[]'::jsonb)) = 0) THEN
      v_window_label := CASE p_window
        WHEN 'pagi' THEN 'Pagi (09.00–12.00 WIB)'
        WHEN 'siang' THEN 'Siang (12.00–15.00 WIB)'
        ELSE 'Sore (15.00–18.00 WIB)'
      END;
    ELSE
      RAISE EXCEPTION 'Slot waktu "%" tidak tersedia dalam jadwal layanan.', COALESCE(p_window, '') USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  IF p_date < v_today THEN
    RAISE EXCEPTION 'Tanggal pengantaran tidak boleh di masa lalu.' USING ERRCODE = 'P0001';
  END IF;
  IF p_date > (v_today + v_max_advance) THEN
    RAISE EXCEPTION 'Tanggal pengantaran maksimal % hari ke depan.', v_max_advance USING ERRCODE = 'P0001';
  END IF;

  v_isodow := EXTRACT(ISODOW FROM p_date)::integer;
  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(COALESCE(v_sched -> 'service_days', '[1,2,3,4,5,6]'::jsonb)) AS d
    WHERE d::integer = v_isodow
  ) THEN
    RAISE EXCEPTION 'Pengantaran tidak beroperasi pada hari tersebut sesuai jadwal layanan.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(COALESCE(v_sched -> 'holidays', '[]'::jsonb)) AS h
    WHERE h = to_char(p_date, 'YYYY-MM-DD')
  ) THEN
    RAISE EXCEPTION 'Tanggal % adalah hari libur layanan pengantaran.', p_date USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);

  UPDATE public.orders
  SET confirmed_delivery_date = p_date,
      confirmed_delivery_window = p_window,
      delivery_confirmed_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
  VALUES (
    v_order.id,
    v_order.status,
    v_order.status,
    format('Jadwal pengantaran dikonfirmasi: %s, %s%s', to_char(p_date, 'DD Mon YYYY'), v_window_label, CASE WHEN v_clean_note IS NOT NULL THEN ' — ' || v_clean_note ELSE '' END),
    v_uid
  );

  PERFORM set_config('vcom.order_rpc_bypass', '', true);

  PERFORM public.log_admin_action(
    'order_delivery_confirmed',
    'order',
    v_order.id::text,
    format('Mengonfirmasi jadwal kirim pesanan %s (%s, %s)', v_order.order_number, p_date, p_window),
    NULL,
    jsonb_build_object('confirmed_delivery_date', p_date, 'confirmed_delivery_window', p_window)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_confirm_delivery(uuid, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_delivery(uuid, date, text, text) TO authenticated;
