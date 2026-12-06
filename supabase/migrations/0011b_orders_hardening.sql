-- =============================================================================
-- Migration 0011b: Orders Hardening (Phase 5 Closing Checks)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================
-- 1. create_order:
--    - Memanggil expire_stale_orders() secara global sebelum cek batas & stok.
--    - Batas penimbunan: total unit di seluruh pesanan 'pending' per user <= 20.
--    - payment_code (1..999) dijamin tidak bentrok antar pesanan terbuka
--      (pending + unpaid/proof_submitted) dengan total dasar yang sama.
-- 2. pg_cron: mencoba mengaktifkan & menjadwalkan expire_stale_orders() tiap 15 menit.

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

  -- Simpan snapshot item dari data produk di DB (mengabaikan nama/harga klien)
  INSERT INTO public.order_items (order_id, product_id, name_snapshot, price_snapshot, qty)
  SELECT
    v_order.id,
    p.id,
    p.name,
    p.sale_price,
    (elem ->> 'qty')::integer
  FROM jsonb_array_elements(p_items) AS elem
  JOIN public.products p ON p.id = (elem ->> 'product_id')::uuid;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, text) TO authenticated;

-- Jadwalkan expire_stale_orders() setiap 15 menit bila pg_cron tersedia di instance ini
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
      IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vcom_expire_stale_orders') THEN
        PERFORM cron.schedule(
          'vcom_expire_stale_orders',
          '*/15 * * * *',
          'SELECT public.expire_stale_orders();'
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_cron tidak dapat dijadwalkan di lingkungan ini: %', SQLERRM;
    END;
  END IF;
END
$$;
