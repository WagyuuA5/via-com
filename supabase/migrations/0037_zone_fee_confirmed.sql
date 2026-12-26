-- =============================================================================
-- Migration 0037: Biaya Pengantaran Terkonfirmasi (Fase 13 Bagian 1.1)
-- =============================================================================
-- - Menambah kolom delivery_zones.fee_confirmed (boolean, default false)
-- - Semua zona seed otomatis false hingga admin mengonfirmasi tarif nyata
-- - create_order() menolak zona yang belum terkonfirmasi dengan pesan ramah
-- - admin_upsert_delivery_zone(p jsonb) (signature sama) menyimpan fee_confirmed
-- - admin_confirm_city_zone_fees(p_city, p_confirmed) untuk konfirmasi massal per kota
-- =============================================================================

ALTER TABLE public.delivery_zones
  ADD COLUMN IF NOT EXISTS fee_confirmed boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_delivery_zones_active_confirmed
  ON public.delivery_zones (is_active, fee_confirmed);

-- Perbarui admin_upsert_delivery_zone (SIGNATURE SAMA)
CREATE OR REPLACE FUNCTION public.admin_upsert_delivery_zone(p jsonb)
RETURNS public.delivery_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_id uuid;
  v_city text;
  v_district text;
  v_province text;
  v_display_label text;
  v_base_fee numeric(14, 2);
  v_per_km_fee numeric(14, 2);
  v_eta_min integer;
  v_eta_max integer;
  v_lat double precision;
  v_lng double precision;
  v_is_active boolean;
  v_fee_confirmed boolean;
  v_before jsonb := NULL;
  v_row public.delivery_zones;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_id := NULLIF(trim(COALESCE(p ->> 'id', '')), '')::uuid;
  v_city := trim(COALESCE(p ->> 'city', ''));
  v_district := trim(COALESCE(p ->> 'district', ''));
  v_province := trim(COALESCE(p ->> 'province', ''));
  v_display_label := NULLIF(trim(COALESCE(p ->> 'display_label', '')), '');
  v_base_fee := COALESCE((p ->> 'base_fee')::numeric(14, 2), -1);
  v_per_km_fee := COALESCE((p ->> 'per_km_fee')::numeric(14, 2), 0);
  v_eta_min := COALESCE((p ->> 'eta_days_min')::integer, 0);
  v_eta_max := COALESCE((p ->> 'eta_days_max')::integer, 0);
  v_lat := NULLIF(trim(COALESCE(p ->> 'latitude', '')), '')::double precision;
  v_lng := NULLIF(trim(COALESCE(p ->> 'longitude', '')), '')::double precision;
  v_is_active := COALESCE((p ->> 'is_active')::boolean, true);
  v_fee_confirmed := COALESCE((p ->> 'fee_confirmed')::boolean, false);

  IF char_length(v_city) < 2 OR char_length(v_district) < 2 OR char_length(v_province) < 2 THEN
    RAISE EXCEPTION 'Kota, kecamatan, dan provinsi wajib diisi.' USING ERRCODE = 'P0001';
  END IF;
  IF v_base_fee < 0 OR v_per_km_fee < 0 THEN
    RAISE EXCEPTION 'Ongkos kirim tidak boleh negatif.' USING ERRCODE = 'P0001';
  END IF;
  IF v_eta_min < 1 OR v_eta_max < v_eta_min OR v_eta_max > 30 THEN
    RAISE EXCEPTION 'Estimasi hari (eta_days_min..eta_days_max) tidak valid.' USING ERRCODE = 'P0001';
  END IF;
  IF (v_lat IS NULL) <> (v_lng IS NULL) THEN
    RAISE EXCEPTION 'Koordinat latitude dan longitude harus diisi berpasangan.' USING ERRCODE = 'P0001';
  END IF;
  IF v_lat IS NOT NULL AND (v_lat < -90 OR v_lat > 90 OR v_lng < -180 OR v_lng > 180) THEN
    RAISE EXCEPTION 'Koordinat latitude (-90..90) atau longitude (-180..180) di luar rentang.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.delivery_zones z
    WHERE lower(trim(z.city)) = lower(v_city)
      AND lower(trim(z.district)) = lower(v_district)
      AND (v_id IS NULL OR z.id <> v_id)
  ) THEN
    RAISE EXCEPTION 'Zona untuk %, % sudah terdaftar.', v_district, v_city USING ERRCODE = '23505';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.delivery_zones (
      city, district, province, display_label, base_fee, per_km_fee,
      eta_days_min, eta_days_max, latitude, longitude, is_active, fee_confirmed
    )
    VALUES (
      v_city, v_district, v_province, COALESCE(v_display_label, v_district || ', ' || v_city),
      v_base_fee, v_per_km_fee, v_eta_min, v_eta_max, v_lat, v_lng, v_is_active, v_fee_confirmed
    )
    RETURNING * INTO v_row;
  ELSE
    SELECT jsonb_build_object(
      'base_fee', base_fee, 'eta_days_min', eta_days_min, 'eta_days_max', eta_days_max,
      'is_active', is_active, 'fee_confirmed', fee_confirmed
    )
    INTO v_before
    FROM public.delivery_zones WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Zona pengantaran tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.delivery_zones
    SET city = v_city,
        district = v_district,
        province = v_province,
        display_label = COALESCE(v_display_label, v_district || ', ' || v_city),
        base_fee = v_base_fee,
        per_km_fee = v_per_km_fee,
        eta_days_min = v_eta_min,
        eta_days_max = v_eta_max,
        latitude = v_lat,
        longitude = v_lng,
        is_active = v_is_active,
        fee_confirmed = v_fee_confirmed,
        updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  PERFORM public.log_admin_action(
    CASE WHEN v_id IS NULL THEN 'delivery_zone_created' ELSE 'delivery_zone_updated' END,
    'delivery_zone',
    v_row.id::text,
    format('%s zona %s, %s (fee_confirmed=%s)', CASE WHEN v_id IS NULL THEN 'Menambah' ELSE 'Memperbarui' END, v_row.district, v_row.city, v_row.fee_confirmed),
    v_before,
    jsonb_build_object(
      'base_fee', v_row.base_fee, 'eta_days_min', v_row.eta_days_min,
      'eta_days_max', v_row.eta_days_max, 'is_active', v_row.is_active,
      'fee_confirmed', v_row.fee_confirmed
    )
  );

  RETURN v_row;
END;
$function$;

-- Aksi massal konfirmasi tarif per kota
CREATE OR REPLACE FUNCTION public.admin_confirm_city_zone_fees(
  p_city text,
  p_confirmed boolean DEFAULT true
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_city text;
  v_count integer := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_city := trim(COALESCE(p_city, ''));
  IF char_length(v_city) < 2 THEN
    RAISE EXCEPTION 'Nama kota wajib diisi.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.delivery_zones
  SET fee_confirmed = COALESCE(p_confirmed, true),
      updated_at = now()
  WHERE lower(trim(city)) = lower(v_city);

  GET DIAGNOSTICS v_count = ROW_COUNT;

  PERFORM public.log_admin_action(
    'delivery_zone_bulk_confirm',
    'delivery_zone',
    v_city,
    format('Konfirmasi massal ongkir kota %s (%s zona, fee_confirmed=%s)', v_city, v_count, COALESCE(p_confirmed, true)),
    NULL,
    jsonb_build_object('city', v_city, 'affected', v_count, 'fee_confirmed', COALESCE(p_confirmed, true))
  );

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_confirm_city_zone_fees(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_city_zone_fees(text, boolean) TO authenticated;

-- Perbarui create_order (SIGNATURE SAMA) agar menolak zona fee_confirmed = false
CREATE OR REPLACE FUNCTION public.create_order(
  p_address_id uuid,
  p_items jsonb,
  p_note text DEFAULT NULL::text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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

  PERFORM public.expire_stale_orders();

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

  IF p_note IS NOT NULL AND char_length(trim(p_note)) > 1000 THEN
    RAISE EXCEPTION 'Catatan pesanan maksimal 1000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_addr
  FROM public.addresses
  WHERE id = p_address_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alamat pengiriman tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;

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

  IF NOT v_zone.fee_confirmed THEN
    RAISE EXCEPTION 'Ongkos kirim untuk area (%, %) perlu konfirmasi admin terlebih dahulu. Silakan hubungi kami via WhatsApp.', v_addr.district, v_addr.city
      USING ERRCODE = 'P0001';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja kosong.' USING ERRCODE = 'P0001';
  END IF;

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

  SELECT COALESCE(SUM(oi.qty), 0)::integer INTO v_pending_units
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.user_id = v_uid
    AND o.status = 'pending'::public.order_status;

  IF (v_pending_units + v_total_units) > 20 THEN
    RAISE EXCEPTION 'Batas penimbunan tercapai: total unit pada seluruh pesanan menunggu pembayaran maksimal 20 unit (saat ini % unit tertunda).', v_pending_units
      USING ERRCODE = 'P0001';
  END IF;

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
    user_id, status, subtotal, shipping_fee, payment_code, total,
    address_id, address_snapshot, payment_status, customer_note, expires_at
  )
  VALUES (
    v_uid, 'pending'::public.order_status, v_subtotal, v_zone.base_fee, v_payment_code, v_total,
    v_addr.id,
    jsonb_build_object(
      'label', v_addr.label, 'recipient', v_addr.recipient, 'phone', v_addr.phone,
      'street', v_addr.street, 'district', v_addr.district, 'city', v_addr.city,
      'province', v_addr.province, 'postal_code', v_addr.postal_code
    ),
    'unpaid', NULLIF(trim(COALESCE(p_note, '')), ''), now() + interval '24 hours'
  )
  RETURNING * INTO v_order;

  INSERT INTO public.order_items (order_id, product_id, name_snapshot, price_snapshot, qty)
  SELECT
    v_order.id, p.id, p.name, p.sale_price, (elem ->> 'qty')::integer
  FROM jsonb_array_elements(p_items) AS elem
  JOIN public.products p ON p.id = (elem ->> 'product_id')::uuid;

  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  SELECT oi.product_id, 'sale', -oi.qty, 'order:' || v_order.order_number, v_uid
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id AND oi.product_id IS NOT NULL;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.order_event_note', '', true);

  RETURN v_order;
END;
$function$;
