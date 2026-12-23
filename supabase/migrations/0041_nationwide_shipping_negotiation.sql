-- ==========================================================================
-- Migration 0041: Pengantaran Seluruh Indonesia & Negosiasi Ongkir Manual (Fase 14)
-- Target Supabase project: v-com-id (xxygmrowmxiutzynbojl)
--
-- Alur:
--   pending_quote -> admin_quote_order_shipping -> quoted
--   -> customer_respond_shipping_quote('approve' | 'appeal' (maks 3x) | 'cancel')
--   -> admin_resolve_shipping_appeal('accept' | 'counter' | 'reject')
--   -> setelah 'approved', expires_at (batas waktu bayar 24 jam) mulai dihitung
--   -> submit_payment_proof menolak unggah bukti bayar bila shipping_status <> 'approved'.
--
-- Perlakuan stok selama menunggu ongkir:
--   Stok jual tetap tereservasi sejak pesanan dibuat agar tidak terjadi oversell;
--   bila pelanggan membatalkan atau pesanan kedaluwarsa, stok dikembalikan atomik.
-- ==========================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_status text NOT NULL DEFAULT 'pending_quote',
  ADD COLUMN IF NOT EXISTS shipping_courier text,
  ADD COLUMN IF NOT EXISTS shipping_eta_text text,
  ADD COLUMN IF NOT EXISTS shipping_quote_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS shipping_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS shipping_appeal_count smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_maps_url text;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_shipping_status_chk,
  ADD CONSTRAINT orders_shipping_status_chk
    CHECK (shipping_status IN ('pending_quote', 'quoted', 'appealed', 'approved', 'cancelled'));

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_shipping_appeal_count_chk,
  ADD CONSTRAINT orders_shipping_appeal_count_chk
    CHECK (shipping_appeal_count BETWEEN 0 AND 3);

CREATE TABLE IF NOT EXISTS public.shipping_negotiation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text NOT NULL CHECK (actor_role IN ('admin', 'customer')),
  event_type text NOT NULL CHECK (
    event_type IN (
      'quote_sent',
      'appeal_submitted',
      'appeal_accepted',
      'appeal_countered',
      'appeal_rejected',
      'quote_approved',
      'order_cancelled'
    )
  ),
  proposed_fee numeric(14, 2),
  courier text,
  eta_text text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipping_neg_events_order
  ON public.shipping_negotiation_events (order_id, created_at DESC);

ALTER TABLE public.shipping_negotiation_events ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS tunggal per peran (tanpa permissive ganda; tanpa tulis langsung)
CREATE POLICY shipping_neg_select_authenticated
  ON public.shipping_negotiation_events
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = shipping_negotiation_events.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

-- 1. RPC admin_quote_order_shipping
CREATE OR REPLACE FUNCTION public.admin_quote_order_shipping(
  p_order_id uuid,
  p_fee numeric,
  p_courier text,
  p_eta text,
  p_valid_hours integer DEFAULT 48
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_clean_courier text;
  v_clean_eta text;
  v_hours integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi yang dapat menetapkan ongkir.' USING ERRCODE = '42501';
  END IF;

  IF p_fee IS NULL OR p_fee < 0 OR p_fee > 100000000 THEN
    RAISE EXCEPTION 'Ongkir harus antara Rp 0 hingga Rp 100.000.000.' USING ERRCODE = '22023';
  END IF;

  v_clean_courier := trim(COALESCE(p_courier, ''));
  v_clean_eta := trim(COALESCE(p_eta, ''));
  IF char_length(v_clean_courier) < 2 OR char_length(v_clean_courier) > 80 THEN
    RAISE EXCEPTION 'Nama kurir wajib diisi (2–80 karakter).' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_clean_eta) < 2 OR char_length(v_clean_eta) > 100 THEN
    RAISE EXCEPTION 'Estimasi pengiriman wajib diisi (2–100 karakter).' USING ERRCODE = '22023';
  END IF;

  v_hours := GREATEST(1, LEAST(COALESCE(p_valid_hours, 48), 168));

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status <> 'pending'::public.order_status THEN
    RAISE EXCEPTION 'Ongkir hanya dapat ditetapkan untuk pesanan berstatus pending.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', format('Admin mengirim penawaran ongkir Rp %s (%s)', p_fee, v_clean_courier), true);

  UPDATE public.orders
  SET shipping_fee = p_fee,
      total = subtotal + p_fee + COALESCE(payment_code, 0),
      shipping_courier = v_clean_courier,
      courier_name = v_clean_courier,
      shipping_eta_text = v_clean_eta,
      shipping_quote_expires_at = now() + make_interval(hours => v_hours),
      shipping_status = 'quoted',
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  INSERT INTO public.shipping_negotiation_events (
    order_id, actor_id, actor_role, event_type, proposed_fee, courier, eta_text, reason
  ) VALUES (
    p_order_id, (SELECT auth.uid()), 'admin', 'quote_sent', p_fee, v_clean_courier, v_clean_eta,
    format('Penawaran ongkir berlaku %s jam', v_hours)
  );

  PERFORM public.log_admin_action(
    'order.shipping_quoted',
    'order',
    p_order_id::text,
    format('Menetapkan ongkir %s: Rp %s (%s, %s)', v_order.order_number, p_fee, v_clean_courier, v_clean_eta),
    NULL,
    jsonb_build_object('shipping_fee', p_fee, 'courier', v_clean_courier, 'eta', v_clean_eta, 'valid_hours', v_hours)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_quote_order_shipping(uuid, numeric, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_quote_order_shipping(uuid, numeric, text, text, integer) TO authenticated;

-- 2. RPC customer_respond_shipping_quote (approve | appeal (maks 3x) | cancel)
CREATE OR REPLACE FUNCTION public.customer_respond_shipping_quote(
  p_order_id uuid,
  p_action text,
  p_proposed_fee numeric DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order public.orders;
  v_clean_reason text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke pesanan ini.' USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending'::public.order_status THEN
    RAISE EXCEPTION 'Pesanan sudah tidak berstatus pending.' USING ERRCODE = 'P0001';
  END IF;

  IF p_action = 'approve' THEN
    IF v_order.shipping_status <> 'quoted' THEN
      RAISE EXCEPTION 'Belum ada penawaran ongkir aktif untuk disetujui.' USING ERRCODE = 'P0001';
    END IF;
    IF v_order.shipping_quote_expires_at IS NOT NULL AND v_order.shipping_quote_expires_at <= now() THEN
      RAISE EXCEPTION 'Masa berlaku penawaran ongkir telah habis. Minta admin memperbarui ongkir.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
    PERFORM set_config('vcom.order_event_note', 'Pelanggan menyetujui ongkir; batas waktu bayar 24 jam dimulai', true);

    UPDATE public.orders
    SET shipping_status = 'approved',
        shipping_approved_at = now(),
        expires_at = now() + interval '24 hours',
        updated_at = now()
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    PERFORM set_config('vcom.order_rpc_bypass', '', true);
    PERFORM set_config('vcom.order_event_note', '', true);

    INSERT INTO public.shipping_negotiation_events (
      order_id, actor_id, actor_role, event_type, proposed_fee, courier, eta_text, reason
    ) VALUES (
      p_order_id, v_uid, 'customer', 'quote_approved', v_order.shipping_fee,
      v_order.shipping_courier, v_order.shipping_eta_text, 'Pelanggan menyetujui ongkir'
    );

  ELSIF p_action = 'appeal' THEN
    IF v_order.shipping_status <> 'quoted' THEN
      RAISE EXCEPTION 'Banding hanya dapat diajukan saat ada penawaran ongkir dari admin.' USING ERRCODE = 'P0001';
    END IF;
    IF v_order.shipping_appeal_count >= 3 THEN
      RAISE EXCEPTION 'Batas maksimal banding ongkir (3 kali) telah tercapai.' USING ERRCODE = 'P0001';
    END IF;
    IF p_proposed_fee IS NULL OR p_proposed_fee < 0 OR p_proposed_fee > 100000000 THEN
      RAISE EXCEPTION 'Harga usulan banding tidak valid.' USING ERRCODE = '22023';
    END IF;
    v_clean_reason := trim(COALESCE(p_reason, ''));
    IF char_length(v_clean_reason) < 5 OR char_length(v_clean_reason) > 500 THEN
      RAISE EXCEPTION 'Alasan banding wajib diisi (5–500 karakter).' USING ERRCODE = '22023';
    END IF;

    -- Pelanggan TIDAK BOLEH mengubah shipping_fee secara langsung; hanya status & riwayat
    PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
    PERFORM set_config('vcom.order_event_note', format('Pelanggan mengajukan banding ongkir ke-%s', v_order.shipping_appeal_count + 1), true);

    UPDATE public.orders
    SET shipping_status = 'appealed',
        shipping_appeal_count = shipping_appeal_count + 1,
        updated_at = now()
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    PERFORM set_config('vcom.order_rpc_bypass', '', true);
    PERFORM set_config('vcom.order_event_note', '', true);

    INSERT INTO public.shipping_negotiation_events (
      order_id, actor_id, actor_role, event_type, proposed_fee, reason
    ) VALUES (
      p_order_id, v_uid, 'customer', 'appeal_submitted', p_proposed_fee, v_clean_reason
    );

  ELSIF p_action = 'cancel' THEN
    PERFORM public.cancel_order(p_order_id, COALESCE(NULLIF(trim(p_reason), ''), 'Pelanggan membatalkan saat negosiasi ongkir'));

    PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
    UPDATE public.orders
    SET shipping_status = 'cancelled', updated_at = now()
    WHERE id = p_order_id
    RETURNING * INTO v_order;
    PERFORM set_config('vcom.order_rpc_bypass', '', true);

    INSERT INTO public.shipping_negotiation_events (
      order_id, actor_id, actor_role, event_type, reason
    ) VALUES (
      p_order_id, v_uid, 'customer', 'order_cancelled', COALESCE(NULLIF(trim(p_reason), ''), 'Dibatalkan pelanggan')
    );
  ELSE
    RAISE EXCEPTION 'Aksi tidak valid: % (harus approve, appeal, atau cancel)', p_action USING ERRCODE = '22023';
  END IF;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_respond_shipping_quote(uuid, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_respond_shipping_quote(uuid, text, numeric, text) TO authenticated;

-- 3. RPC admin_resolve_shipping_appeal (accept | counter | reject)
CREATE OR REPLACE FUNCTION public.admin_resolve_shipping_appeal(
  p_order_id uuid,
  p_decision text,
  p_final_fee numeric DEFAULT NULL,
  p_courier text DEFAULT NULL,
  p_eta text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_new_fee numeric;
  v_courier text;
  v_eta text;
  v_event text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi.' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('accept', 'counter', 'reject') THEN
    RAISE EXCEPTION 'Keputusan banding harus accept, counter, atau reject.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.shipping_status <> 'appealed' THEN
    RAISE EXCEPTION 'Pesanan tidak sedang dalam status banding ongkir.' USING ERRCODE = 'P0001';
  END IF;

  v_new_fee := CASE
    WHEN p_decision IN ('accept', 'counter') THEN COALESCE(p_final_fee, v_order.shipping_fee)
    ELSE v_order.shipping_fee
  END;

  IF v_new_fee < 0 OR v_new_fee > 100000000 THEN
    RAISE EXCEPTION 'Ongkir akhir tidak valid.' USING ERRCODE = '22023';
  END IF;

  v_courier := COALESCE(NULLIF(trim(COALESCE(p_courier, '')), ''), v_order.shipping_courier, 'Kurir Via Computer');
  v_eta := COALESCE(NULLIF(trim(COALESCE(p_eta, '')), ''), v_order.shipping_eta_text, 'Menunggu jadwal');
  v_event := CASE p_decision
    WHEN 'accept' THEN 'appeal_accepted'
    WHEN 'counter' THEN 'appeal_countered'
    ELSE 'appeal_rejected'
  END;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', format('Admin memutuskan banding ongkir: %s (Rp %s)', p_decision, v_new_fee), true);

  UPDATE public.orders
  SET shipping_fee = v_new_fee,
      total = subtotal + v_new_fee + COALESCE(payment_code, 0),
      shipping_courier = v_courier,
      courier_name = v_courier,
      shipping_eta_text = v_eta,
      shipping_quote_expires_at = now() + interval '48 hours',
      shipping_status = 'quoted',
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  INSERT INTO public.shipping_negotiation_events (
    order_id, actor_id, actor_role, event_type, proposed_fee, courier, eta_text, reason
  ) VALUES (
    p_order_id, (SELECT auth.uid()), 'admin', v_event, v_new_fee, v_courier, v_eta,
    NULLIF(trim(COALESCE(p_note, '')), '')
  );

  PERFORM public.log_admin_action(
    'order.shipping_appeal_resolved',
    'order',
    p_order_id::text,
    format('Keputusan banding ongkir %s: %s (Rp %s)', v_order.order_number, p_decision, v_new_fee),
    NULL,
    jsonb_build_object('decision', p_decision, 'shipping_fee', v_new_fee, 'courier', v_courier, 'eta', v_eta, 'note', p_note)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_resolve_shipping_appeal(uuid, text, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_shipping_appeal(uuid, text, numeric, text, text, text) TO authenticated;

-- 4. Perbarui submit_payment_proof (SIGNATURE SAMA): wajib shipping_status = 'approved'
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

  IF v_order.shipping_status <> 'approved' THEN
    RAISE EXCEPTION 'Ongkir belum disetujui. Setujui penawaran ongkir dari admin sebelum membayar.' USING ERRCODE = 'P0001';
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
