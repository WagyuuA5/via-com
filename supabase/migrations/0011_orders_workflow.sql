-- =============================================================================
-- Migration 0011: Orders Workflow, Stock Sale, orders_events, RPCs & Storage
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tambah kolom stok produk jual pada public.products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_sale integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_stock_sale_nonneg_chk') THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_stock_sale_nonneg_chk CHECK (stock_sale >= 0);
  END IF;
END
$$;

-- 2. Tambah kolom workflow pembayaran & snapshot alamat pada public.orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_code integer,
  ADD COLUMN IF NOT EXISTS payment_proof_path text,
  ADD COLUMN IF NOT EXISTS customer_note text,
  ADD COLUMN IF NOT EXISTS address_snapshot jsonb;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_code_range_chk') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_payment_code_range_chk
      CHECK (payment_code IS NULL OR (payment_code >= 1 AND payment_code <= 999));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_status_chk') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_payment_status_chk
      CHECK (payment_status IN ('unpaid', 'proof_submitted', 'paid', 'failed', 'refunded'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_customer_note_len_chk') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_customer_note_len_chk
      CHECK (customer_note IS NULL OR char_length(customer_note) <= 1000);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_orders_pending_expires
  ON public.orders (status, payment_status, expires_at)
  WHERE status = 'pending' AND payment_status = 'unpaid';

-- 3. Tabel orders_events (riwayat perubahan status pesanan)
CREATE TABLE IF NOT EXISTS public.orders_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  note text,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.orders_events IS 'Log otomatis setiap perubahan status pesanan B2C.';

CREATE INDEX IF NOT EXISTS idx_orders_events_order_id ON public.orders_events (order_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_orders_events_created_by ON public.orders_events (created_by);

ALTER TABLE public.orders_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders_events' AND policyname = 'orders_events_select_own_or_admin') THEN
    CREATE POLICY orders_events_select_own_or_admin ON public.orders_events
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = orders_events.order_id AND o.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders_events' AND policyname = 'orders_events_insert_admin_only') THEN
    CREATE POLICY orders_events_insert_admin_only ON public.orders_events
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;
END
$$;

-- 4. Trigger pencatat otomatis ke public.orders_events
CREATE OR REPLACE FUNCTION public.log_order_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_note text;
BEGIN
  v_note := NULLIF(trim(COALESCE(current_setting('vcom.order_event_note', true), '')), '');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
    VALUES (
      NEW.id,
      NULL,
      NEW.status,
      COALESCE(v_note, 'Pesanan dibuat, menunggu pembayaran'),
      COALESCE((SELECT auth.uid()), NEW.user_id)
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.orders_events (order_id, from_status, to_status, note, created_by)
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

REVOKE ALL ON FUNCTION public.log_order_status_event() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_log_order_status_event') THEN
    CREATE TRIGGER trg_log_order_status_event
      AFTER INSERT OR UPDATE OF status ON public.orders
      FOR EACH ROW
      EXECUTE FUNCTION public.log_order_status_event();
  END IF;
END
$$;

-- 5. Trigger guard: blokir mutasi langsung non-admin pada public.orders
CREATE OR REPLACE FUNCTION public.guard_order_mutation()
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

  v_rpc_bypass := current_setting('vcom.order_rpc_bypass', true);
  IF COALESCE(v_rpc_bypass, '') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  RAISE EXCEPTION 'Forbidden: perubahan pesanan hanya dapat dilakukan melalui alur resmi'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.guard_order_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_guard_order_mutation') THEN
    CREATE TRIGGER trg_guard_order_mutation
      BEFORE INSERT OR UPDATE OR DELETE ON public.orders
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_order_mutation();
  END IF;
END
$$;

-- 6. Hardening RLS: orders & order_items hanya boleh ditulis oleh admin (user wajib lewat RPC)
ALTER POLICY orders_insert_own_or_admin ON public.orders
  TO authenticated
  WITH CHECK (public.is_admin());

ALTER POLICY orders_update_own_or_admin ON public.orders
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

ALTER POLICY order_items_insert_own_or_admin ON public.order_items
  TO authenticated
  WITH CHECK (public.is_admin());

-- 7. Fungsi expire_stale_orders() (internal / cron / dipanggil RPC)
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
    SELECT id
    FROM public.orders
    WHERE status = 'pending'::public.order_status
      AND payment_status = 'unpaid'
      AND expires_at IS NOT NULL
      AND expires_at <= now()
    FOR UPDATE SKIP LOCKED
  LOOP
    -- Kembalikan stok produk jual secara atomik
    UPDATE public.products p
    SET stock_sale = p.stock_sale + oi.qty
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id = p.id;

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

REVOKE ALL ON FUNCTION public.expire_stale_orders() FROM PUBLIC, anon, authenticated;

-- Wrapper lazy aman untuk user login (hanya mengeksekusi kadaluwarsa pesanan miliknya)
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
    SELECT id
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

REVOKE ALL ON FUNCTION public.expire_own_stale_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expire_own_stale_orders() TO authenticated;

-- 8. RPC create_order(p_address_id, p_items, p_note)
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
  v_recent_count integer;
  v_addr public.addresses;
  v_zone public.delivery_zones;
  v_item record;
  v_product record;
  v_total_units integer := 0;
  v_subtotal numeric(14, 2) := 0;
  v_payment_code integer;
  v_total numeric(14, 2);
  v_order public.orders;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  -- Bersihkan pesanan kedaluwarsa terlebih dahulu agar stok yang menggantung kembali tersedia
  PERFORM public.expire_stale_orders();

  -- Validasi batas pesanan per user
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

  -- Validasi catatan
  IF p_note IS NOT NULL AND char_length(trim(p_note)) > 1000 THEN
    RAISE EXCEPTION 'Catatan pesanan maksimal 1000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  -- Validasi alamat milik user
  SELECT * INTO v_addr
  FROM public.addresses
  WHERE id = p_address_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alamat pengiriman tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;

  -- Validasi area Jabodetabek aktif di delivery_zones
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

  -- Validasi struktur p_items
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja kosong.' USING ERRCODE = 'P0001';
  END IF;

  -- Validasi item, duplikasi, qty (1..10), dan total unit (<= 20)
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

  -- Kunci baris produk berurutan berdasarkan id (cegah deadlock) & kurangi stock_sale secara atomik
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

  v_payment_code := floor(random() * 999 + 1)::integer;
  v_total := v_subtotal + v_zone.base_fee + v_payment_code;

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

-- 9. RPC cancel_order(p_order_id, p_note)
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

  -- Kembalikan stok produk jual secara atomik
  UPDATE public.products p
  SET stock_sale = p.stock_sale + oi.qty
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id
    AND oi.product_id = p.id;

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

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text) TO authenticated;

-- 10. RPC submit_payment_proof(p_order_id, p_path)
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

  UPDATE public.orders
  SET payment_proof_path = p_path,
      payment_status = 'proof_submitted'
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  PERFORM set_config('vcom.order_rpc_bypass', '', true);

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_payment_proof(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(uuid, text) TO authenticated;

-- 11. Storage Bucket privat: payment-proofs (maks 5 MB, JPG/PNG/PDF)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'application/pdf'];

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'payment_proofs_select_own_or_admin') THEN
    CREATE POLICY payment_proofs_select_own_or_admin ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id = 'payment-proofs'
        AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'payment_proofs_insert_own_or_admin') THEN
    CREATE POLICY payment_proofs_insert_own_or_admin ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'payment-proofs'
        AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'payment_proofs_delete_own_or_admin') THEN
    CREATE POLICY payment_proofs_delete_own_or_admin ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'payment-proofs'
        AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
      );
  END IF;
END
$$;
