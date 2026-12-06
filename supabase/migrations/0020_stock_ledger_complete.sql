-- =============================================================================
-- Migration 0020: Buku Besar Stok Lengkap (stock_movements) & Rekonsiliasi
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Catat stok awal ('initial') untuk produk yang sudah ada agar saldo
--    stock_movements (kind = 'sale') sama dengan products.stock_sale saat ini.
INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
SELECT
  p.id,
  'sale',
  p.stock_sale - COALESCE(sm.total_delta, 0),
  'initial',
  NULL
FROM public.products p
LEFT JOIN (
  SELECT product_id, SUM(delta)::integer AS total_delta
  FROM public.stock_movements
  WHERE kind = 'sale'
  GROUP BY product_id
) sm ON sm.product_id = p.id
WHERE (p.stock_sale - COALESCE(sm.total_delta, 0)) <> 0;

-- 2. create_order: catat delta negatif ke stock_movements ('order:<order_number>')
CREATE OR REPLACE FUNCTION public.create_order(
  p_address_id uuid,
  p_items jsonb,
  p_note text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_pending_count integer;
  v_pending_units integer;
  v_recent_count integer;
  v_addr public.addresses;
  v_zone public.delivery_zones;
  v_item record;
  v_product record;
  v_total_units integer := 0;
  v_subtotal numeric(14, 2) := 0;
  v_base_total numeric(14, 2);
  v_payment_code integer;
  v_candidate_code integer;
  v_attempt integer;
  v_total numeric(14, 2);
  v_order public.orders;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  -- 1. Bersihkan seluruh pesanan kedaluwarsa secara global SEBELUM cek batas & stok
  PERFORM public.expire_stale_orders();

  -- 2. Validasi batas pesanan per user
  SELECT count(*) INTO v_pending_count
  FROM public.orders
  WHERE user_id = v_uid AND status = 'pending'::public.order_status;

  IF v_pending_count >= 5 THEN
    RAISE EXCEPTION 'Anda memiliki maksimal 5 pesanan menunggu pembayaran. Selesaikan atau batalkan pesanan sebelumnya.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.orders
  WHERE user_id = v_uid AND created_at >= (now() - interval '24 hours');

  IF v_recent_count >= 10 THEN
    RAISE EXCEPTION 'Batas pemesanan tercapai: maksimal 10 pesanan baru dalam 24 jam.'
      USING ERRCODE = 'P0001';
  END IF;

  -- 3. Validasi catatan
  IF p_note IS NOT NULL AND char_length(trim(p_note)) > 1000 THEN
    RAISE EXCEPTION 'Catatan pesanan maksimal 1000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  -- 4. Validasi alamat milik user
  SELECT * INTO v_addr
  FROM public.addresses
  WHERE id = p_address_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alamat pengiriman tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;

  -- 5. Validasi area Jabodetabek aktif di delivery_zones
  SELECT * INTO v_zone
  FROM public.delivery_zones
  WHERE lower(trim(city)) = lower(trim(v_addr.city))
    AND lower(trim(district)) = lower(trim(v_addr.district))
    AND is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Area pengantaran (%, %) di luar jangkauan Jabodetabek kami.', v_addr.district, v_addr.city
      USING ERRCODE = 'P0001';
  END IF;

  -- 6. Validasi struktur p_items
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja kosong.' USING ERRCODE = 'P0001';
  END IF;

  -- 7. Validasi item, duplikasi, qty (1..10), dan total unit (<= 20 per pesanan)
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      (elem ->> 'qty')::integer AS qty
    FROM jsonb_array_elements(p_items) AS elem
  LOOP
    IF v_item.product_id IS NULL OR v_item.qty IS NULL OR v_item.qty < 1 OR v_item.qty > 10 THEN
      RAISE EXCEPTION 'Jumlah per produk harus antara 1 hingga 10 unit.' USING ERRCODE = 'P0001';
    END IF;
    v_total_units := v_total_units + v_item.qty;
  END LOOP;

  IF v_total_units > 20 THEN
    RAISE EXCEPTION 'Maksimal 20 total unit per pesanan.' USING ERRCODE = 'P0001';
  END IF;

  IF (
    SELECT count(*) <> count(DISTINCT (elem ->> 'product_id'))
    FROM jsonb_array_elements(p_items) AS elem
  ) THEN
    RAISE EXCEPTION 'Produk duplikat tidak diperbolehkan dalam satu pesanan.' USING ERRCODE = 'P0001';
  END IF;

  -- 8. Batas penimbunan: total unit di seluruh pesanan 'pending' user <= 20
  SELECT COALESCE(SUM(oi.qty), 0)::integer
  INTO v_pending_units
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.user_id = v_uid
    AND o.status = 'pending'::public.order_status;

  IF (v_pending_units + v_total_units) > 20 THEN
    RAISE EXCEPTION 'Batas penimbunan tercapai: total unit pada seluruh pesanan menunggu pembayaran maksimal 20 unit (saat ini % unit tertunda).', v_pending_units
      USING ERRCODE = 'P0001';
  END IF;

  -- 9. Kunci baris produk berurutan berdasarkan id (cegah deadlock) & kurangi stock_sale secara atomik
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      (elem ->> 'qty')::integer AS qty
    FROM jsonb_array_elements(p_items) AS elem
    ORDER BY (elem ->> 'product_id')::uuid ASC
  LOOP
    SELECT id, name, sale_price, stock_sale, is_active, is_for_sale
    INTO v_product
    FROM public.products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND OR NOT v_product.is_active OR NOT v_product.is_for_sale OR v_product.sale_price IS NULL THEN
      RAISE EXCEPTION 'Salah satu produk tidak tersedia untuk pembelian.' USING ERRCODE = 'P0001';
    END IF;

    IF v_product.stock_sale < v_item.qty THEN
      RAISE EXCEPTION 'Stok tidak mencukupi untuk % (stok tersisa %)', v_product.name, v_product.stock_sale
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.products
    SET stock_sale = stock_sale - v_item.qty
    WHERE id = v_product.id;

    v_subtotal := v_subtotal + (v_product.sale_price * v_item.qty);
  END LOOP;

  -- 10. Pilih payment_code (1..999) yang tidak bentrok dengan pesanan terbuka bertotal dasar sama
  v_base_total := v_subtotal + v_zone.base_fee;
  PERFORM pg_advisory_xact_lock(hashtext('vcom_paycode_' || v_base_total::text));

  v_payment_code := NULL;
  FOR v_attempt IN 1..25 LOOP
    v_candidate_code := floor(random() * 999 + 1)::integer;
    IF NOT EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.status = 'pending'::public.order_status
        AND o.payment_status IN ('unpaid', 'proof_submitted')
        AND (o.subtotal + o.shipping_fee) = v_base_total
        AND o.payment_code = v_candidate_code
    ) THEN
      v_payment_code := v_candidate_code;
      EXIT;
    END IF;
  END LOOP;

  IF v_payment_code IS NULL THEN
    SELECT gs.code INTO v_payment_code
    FROM generate_series(1, 999) AS gs(code)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.status = 'pending'::public.order_status
        AND o.payment_status IN ('unpaid', 'proof_submitted')
        AND (o.subtotal + o.shipping_fee) = v_base_total
        AND o.payment_code = gs.code
    )
    ORDER BY random()
    LIMIT 1;
  END IF;

  IF v_payment_code IS NULL THEN
    RAISE EXCEPTION 'Kode unik pembayaran sementara penuh untuk nominal ini. Silakan coba beberapa saat lagi.'
      USING ERRCODE = 'P0001';
  END IF;

  v_total := v_base_total + v_payment_code;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', 'Pesanan dibuat, menunggu pembayaran transfer bank', true);

  INSERT INTO public.orders (
    user_id,
    status,
    subtotal,
    shipping_fee,
    payment_code,
    total,
    address_id,
    address_snapshot,
    payment_status,
    customer_note,
    expires_at
  )
  VALUES (
    v_uid,
    'pending'::public.order_status,
    v_subtotal,
    v_zone.base_fee,
    v_payment_code,
    v_total,
    v_addr.id,
    jsonb_build_object(
      'label', v_addr.label,
      'recipient', v_addr.recipient,
      'phone', v_addr.phone,
      'street', v_addr.street,
      'district', v_addr.district,
      'city', v_addr.city,
      'province', v_addr.province,
      'postal_code', v_addr.postal_code
    ),
    'unpaid',
    NULLIF(trim(COALESCE(p_note, '')), ''),
    now() + interval '24 hours'
  )
  RETURNING * INTO v_order;

  INSERT INTO public.order_items (order_id, product_id, name_snapshot, price_snapshot, qty)
  SELECT
    v_order.id,
    p.id,
    p.name,
    p.sale_price,
    (elem ->> 'qty')::integer
  FROM jsonb_array_elements(p_items) AS elem
  JOIN public.products p ON p.id = (elem ->> 'product_id')::uuid;

  -- Catat mutasi pengurangan stok ke buku besar stock_movements
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  SELECT
    oi.product_id,
    'sale',
    -oi.qty,
    'order:' || v_order.order_number,
    v_uid
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id
    AND oi.product_id IS NOT NULL;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$$;

-- 3. cancel_order: catat delta positif ke stock_movements ('cancel:<order_number>')
CREATE OR REPLACE FUNCTION public.cancel_order(
  p_order_id uuid,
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
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: Anda tidak memiliki akses ke pesanan ini.' USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending'::public.order_status
     OR v_order.payment_status NOT IN ('unpaid', 'proof_submitted') THEN
    RAISE EXCEPTION 'Pesanan dengan status % (% ) tidak dapat dibatalkan.', v_order.status, v_order.payment_status
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.products p
  SET stock_sale = p.stock_sale + oi.qty
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id
    AND oi.product_id = p.id;

  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  SELECT
    oi.product_id,
    'sale',
    oi.qty,
    'cancel:' || v_order.order_number,
    v_uid
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id
    AND oi.product_id IS NOT NULL;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config(
    'vcom.order_event_note',
    COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), 'Dibatalkan oleh pembeli'),
    true
  );

  UPDATE public.orders
  SET status = 'cancelled'::public.order_status
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$$;

-- 4. expire_stale_orders: catat delta positif (actor_id = NULL)
CREATE OR REPLACE FUNCTION public.expire_stale_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order record;
  v_expired_count integer := 0;
BEGIN
  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', 'Pesanan kedaluwarsa otomatis karena melewati batas waktu pembayaran', true);

  FOR v_order IN
    SELECT id, order_number
    FROM public.orders
    WHERE status = 'pending'::public.order_status
      AND payment_status = 'unpaid'
      AND expires_at IS NOT NULL
      AND expires_at <= now()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.products p
    SET stock_sale = p.stock_sale + oi.qty
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id = p.id;

    INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
    SELECT
      oi.product_id,
      'sale',
      oi.qty,
      'expire:' || v_order.order_number,
      NULL
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id IS NOT NULL;

    UPDATE public.orders
    SET status = 'cancelled'::public.order_status,
        payment_status = 'failed'
    WHERE id = v_order.id;

    v_expired_count := v_expired_count + 1;
  END LOOP;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_expired_count;
END;
$$;

-- 5. expire_own_stale_orders: catat delta positif (actor_id = NULL)
CREATE OR REPLACE FUNCTION public.expire_own_stale_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_order record;
  v_expired_count integer := 0;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RETURN 0;
  END IF;

  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  PERFORM set_config('vcom.order_event_note', 'Pesanan kedaluwarsa otomatis karena melewati batas waktu pembayaran', true);

  FOR v_order IN
    SELECT id, order_number
    FROM public.orders
    WHERE user_id = v_uid
      AND status = 'pending'::public.order_status
      AND payment_status = 'unpaid'
      AND expires_at IS NOT NULL
      AND expires_at <= now()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.products p
    SET stock_sale = p.stock_sale + oi.qty
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id = p.id;

    INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
    SELECT
      oi.product_id,
      'sale',
      oi.qty,
      'expire:' || v_order.order_number,
      NULL
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id IS NOT NULL;

    UPDATE public.orders
    SET status = 'cancelled'::public.order_status,
        payment_status = 'failed'
    WHERE id = v_order.id;

    v_expired_count := v_expired_count + 1;
  END LOOP;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_expired_count;
END;
$$;

-- 6. Fungsi rekonsiliasi saldo stok jual vs buku besar stock_movements
CREATE OR REPLACE FUNCTION public.reconcile_sale_stock()
RETURNS TABLE (
  product_id uuid,
  slug text,
  stock_sale integer,
  ledger_total integer,
  diff integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    p.id AS product_id,
    p.slug,
    p.stock_sale,
    COALESCE(SUM(sm.delta), 0)::integer AS ledger_total,
    (p.stock_sale - COALESCE(SUM(sm.delta), 0))::integer AS diff
  FROM public.products p
  LEFT JOIN public.stock_movements sm
    ON sm.product_id = p.id AND sm.kind = 'sale'
  GROUP BY p.id, p.slug, p.stock_sale
  ORDER BY p.slug ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_sale_stock() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reconcile_sale_stock() TO authenticated;
