-- =============================================================================
-- Migration 0018: Admin Catalog RPCs, Stock Movements & Product Images Bucket
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tabel stock_movements (append-only, khusus admin)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('sale', 'rental')),
  delta integer NOT NULL CHECK (delta <> 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 300),
  actor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.stock_movements IS 'Riwayat penyesuaian stok jual & sewa oleh admin (append-only).';

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_created
  ON public.stock_movements (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_actor
  ON public.stock_movements (actor_id);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'stock_movements' AND policyname = 'stock_movements_select_admin_only') THEN
    CREATE POLICY stock_movements_select_admin_only ON public.stock_movements
      FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.prevent_stock_movement_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Forbidden: stock_movements bersifat append-only dan tidak dapat diubah atau dihapus'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_stock_movement_mutation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_stock_movement_mutation') THEN
    CREATE TRIGGER trg_prevent_stock_movement_mutation
      BEFORE UPDATE OR DELETE ON public.stock_movements
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_stock_movement_mutation();
  END IF;
END
$$;

-- 2. RPC admin_upsert_category(...)
CREATE OR REPLACE FUNCTION public.admin_upsert_category(
  p_id uuid DEFAULT NULL,
  p_name text DEFAULT '',
  p_slug text DEFAULT '',
  p_parent_id uuid DEFAULT NULL,
  p_sort_order integer DEFAULT 0,
  p_is_active boolean DEFAULT true
)
RETURNS public.categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean_name text;
  v_clean_slug text;
  v_before jsonb := NULL;
  v_cat public.categories;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_clean_name := trim(COALESCE(p_name, ''));
  v_clean_slug := lower(trim(COALESCE(p_slug, '')));

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 100 THEN
    RAISE EXCEPTION 'Nama kategori harus antara 2 hingga 100 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF v_clean_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR char_length(v_clean_slug) > 120 THEN
    RAISE EXCEPTION 'Slug kategori hanya boleh huruf kecil, angka, dan tanda hubung.' USING ERRCODE = 'P0001';
  END IF;

  IF p_id IS NOT NULL AND p_parent_id = p_id THEN
    RAISE EXCEPTION 'Kategori induk tidak boleh menunjuk ke dirinya sendiri.' USING ERRCODE = 'P0001';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.categories (name, slug, parent_id, sort_order, is_active)
    VALUES (v_clean_name, v_clean_slug, p_parent_id, COALESCE(p_sort_order, 0), COALESCE(p_is_active, true))
    RETURNING * INTO v_cat;

    PERFORM public.log_admin_action(
      'category_created',
      'category',
      v_cat.id::text,
      format('Membuat kategori %s (%s)', v_cat.name, v_cat.slug),
      NULL,
      jsonb_build_object('name', v_cat.name, 'slug', v_cat.slug, 'is_active', v_cat.is_active)
    );
  ELSE
    SELECT jsonb_build_object('name', name, 'slug', slug, 'is_active', is_active)
    INTO v_before
    FROM public.categories WHERE id = p_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kategori tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.categories
    SET name = v_clean_name,
        slug = v_clean_slug,
        parent_id = p_parent_id,
        sort_order = COALESCE(p_sort_order, 0),
        is_active = COALESCE(p_is_active, true),
        updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_cat;

    PERFORM public.log_admin_action(
      'category_updated',
      'category',
      v_cat.id::text,
      format('Memperbarui kategori %s (%s)', v_cat.name, v_cat.slug),
      v_before,
      jsonb_build_object('name', v_cat.name, 'slug', v_cat.slug, 'is_active', v_cat.is_active)
    );
  END IF;

  RETURN v_cat;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_category(uuid, text, text, uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_category(uuid, text, text, uuid, integer, boolean) TO authenticated;

-- 3. RPC admin_delete_category(p_id)
CREATE OR REPLACE FUNCTION public.admin_delete_category(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cat public.categories;
  v_prod_count integer;
  v_child_count integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_cat FROM public.categories WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO v_prod_count FROM public.products WHERE category_id = p_id;
  IF v_prod_count > 0 THEN
    RAISE EXCEPTION 'Kategori tidak dapat dihapus karena masih memiliki % produk.', v_prod_count USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_child_count FROM public.categories WHERE parent_id = p_id;
  IF v_child_count > 0 THEN
    RAISE EXCEPTION 'Kategori tidak dapat dihapus karena masih memiliki sub-kategori.' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.categories WHERE id = p_id;

  PERFORM public.log_admin_action(
    'category_deleted',
    'category',
    p_id::text,
    format('Menghapus kategori %s (%s)', v_cat.name, v_cat.slug),
    jsonb_build_object('name', v_cat.name, 'slug', v_cat.slug),
    NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_category(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_category(uuid) TO authenticated;

-- 4. RPC transaksional admin_upsert_product(p jsonb)
CREATE OR REPLACE FUNCTION public.admin_upsert_product(p jsonb)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_name text;
  v_slug text;
  v_brand text;
  v_category_id uuid;
  v_description text;
  v_specs jsonb;
  v_images text[];
  v_is_for_sale boolean;
  v_sale_price numeric(14, 2);
  v_stock_sale integer;
  v_is_for_rent boolean;
  v_is_active boolean;
  v_price_day numeric(14, 2);
  v_price_month numeric(14, 2);
  v_min_qty integer;
  v_min_duration integer;
  v_stock_total integer;
  v_stock_available integer;
  v_before jsonb := NULL;
  v_prod public.products;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_id := NULLIF(trim(COALESCE(p ->> 'id', '')), '')::uuid;
  v_name := trim(COALESCE(p ->> 'name', ''));
  v_slug := lower(trim(COALESCE(p ->> 'slug', '')));
  v_brand := trim(COALESCE(p ->> 'brand', ''));
  v_category_id := NULLIF(trim(COALESCE(p ->> 'category_id', '')), '')::uuid;
  v_description := NULLIF(trim(COALESCE(p ->> 'description', '')), '');
  v_specs := COALESCE(p -> 'specs', '{}'::jsonb);
  v_is_for_sale := COALESCE((p ->> 'is_for_sale')::boolean, false);
  v_sale_price := NULLIF(trim(COALESCE(p ->> 'sale_price', '')), '')::numeric(14, 2);
  v_stock_sale := COALESCE((p ->> 'stock_sale')::integer, 0);
  v_is_for_rent := COALESCE((p ->> 'is_for_rent')::boolean, false);
  v_is_active := COALESCE((p ->> 'is_active')::boolean, true);

  IF char_length(v_name) < 2 OR char_length(v_name) > 180 THEN
    RAISE EXCEPTION 'Nama produk harus antara 2 hingga 180 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR char_length(v_slug) < 2 OR char_length(v_slug) > 160 THEN
    RAISE EXCEPTION 'Slug produk hanya boleh huruf kecil, angka, dan tanda hubung.' USING ERRCODE = 'P0001';
  END IF;

  IF char_length(v_brand) < 2 OR char_length(v_brand) > 100 THEN
    RAISE EXCEPTION 'Merek produk harus antara 2 hingga 100 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF jsonb_typeof(v_specs) <> 'object' THEN
    RAISE EXCEPTION 'Spesifikasi produk harus berupa objek kunci-nilai.' USING ERRCODE = 'P0001';
  END IF;

  IF p ? 'images' AND jsonb_typeof(p -> 'images') = 'array' THEN
    SELECT COALESCE(array_agg(elem), '{}')
    INTO v_images
    FROM jsonb_array_elements_text(p -> 'images') AS elem;
  ELSE
    v_images := '{}';
  END IF;

  IF coalesce(array_length(v_images, 1), 0) > 8 THEN
    RAISE EXCEPTION 'Maksimal 8 gambar per produk.' USING ERRCODE = 'P0001';
  END IF;

  IF v_is_for_sale THEN
    IF v_sale_price IS NULL OR v_sale_price <= 0 THEN
      RAISE EXCEPTION 'Harga jual wajib lebih besar dari 0 bila produk dijual.' USING ERRCODE = 'P0001';
    END IF;
    IF v_stock_sale < 0 THEN
      RAISE EXCEPTION 'Stok jual tidak boleh negatif.' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    v_sale_price := NULL;
    v_stock_sale := GREATEST(v_stock_sale, 0);
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.products (
      category_id, slug, name, brand, description, specs, images,
      is_for_sale, is_for_rent, sale_price, stock_sale, is_active
    )
    VALUES (
      v_category_id, v_slug, v_name, v_brand, v_description, v_specs, v_images,
      v_is_for_sale, v_is_for_rent, v_sale_price, v_stock_sale, v_is_active
    )
    RETURNING * INTO v_prod;
  ELSE
    SELECT jsonb_build_object(
      'name', name, 'slug', slug, 'is_active', is_active,
      'is_for_sale', is_for_sale, 'is_for_rent', is_for_rent,
      'sale_price', sale_price, 'stock_sale', stock_sale
    )
    INTO v_before
    FROM public.products WHERE id = v_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.products
    SET category_id = v_category_id,
        slug = v_slug,
        name = v_name,
        brand = v_brand,
        description = v_description,
        specs = v_specs,
        images = v_images,
        is_for_sale = v_is_for_sale,
        is_for_rent = v_is_for_rent,
        sale_price = v_sale_price,
        stock_sale = v_stock_sale,
        is_active = v_is_active,
        updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_prod;
  END IF;

  -- Upsert rental_items secara atomik dalam transaksi yang sama
  IF v_is_for_rent THEN
    v_price_day := COALESCE((p ->> 'price_per_day')::numeric(14, 2), -1);
    v_price_month := COALESCE((p ->> 'price_per_month')::numeric(14, 2), -1);
    v_min_qty := COALESCE((p ->> 'min_qty')::integer, 1);
    v_min_duration := COALESCE((p ->> 'min_duration_days')::integer, 1);
    v_stock_total := COALESCE((p ->> 'stock_total')::integer, 0);
    v_stock_available := COALESCE((p ->> 'stock_available')::integer, 0);

    IF v_price_day < 0 OR v_price_month < 0 THEN
      RAISE EXCEPTION 'Harga sewa harian dan bulanan tidak boleh negatif.' USING ERRCODE = 'P0001';
    END IF;
    IF v_min_qty < 1 OR v_min_duration < 1 THEN
      RAISE EXCEPTION 'Minimal unit dan durasi sewa harus >= 1.' USING ERRCODE = 'P0001';
    END IF;
    IF v_stock_total < 0 OR v_stock_available < 0 OR v_stock_available > v_stock_total THEN
      RAISE EXCEPTION 'Stok sewa tersedia harus antara 0 hingga stok total.' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.rental_items (
      product_id, stock_total, stock_available, price_per_day, price_per_month, min_qty, min_duration_days
    )
    VALUES (
      v_prod.id, v_stock_total, v_stock_available, v_price_day, v_price_month, v_min_qty, v_min_duration
    )
    ON CONFLICT (product_id) DO UPDATE SET
      stock_total = EXCLUDED.stock_total,
      stock_available = EXCLUDED.stock_available,
      price_per_day = EXCLUDED.price_per_day,
      price_per_month = EXCLUDED.price_per_month,
      min_qty = EXCLUDED.min_qty,
      min_duration_days = EXCLUDED.min_duration_days,
      updated_at = now();
  END IF;

  PERFORM public.log_admin_action(
    CASE WHEN v_id IS NULL THEN 'product_created' ELSE 'product_updated' END,
    'product',
    v_prod.id::text,
    format('%s produk %s (%s)', CASE WHEN v_id IS NULL THEN 'Menambah' ELSE 'Memperbarui' END, v_prod.name, v_prod.slug),
    v_before,
    jsonb_build_object(
      'name', v_prod.name, 'slug', v_prod.slug, 'is_active', v_prod.is_active,
      'is_for_sale', v_prod.is_for_sale, 'is_for_rent', v_prod.is_for_rent,
      'sale_price', v_prod.sale_price, 'stock_sale', v_prod.stock_sale
    )
  );

  RETURN v_prod;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_product(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_product(jsonb) TO authenticated;

-- 5. RPC admin_delete_product(p_id)
CREATE OR REPLACE FUNCTION public.admin_delete_product(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prod public.products;
  v_ref_orders integer;
  v_ref_rfq integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO v_ref_orders FROM public.order_items WHERE product_id = p_id;
  SELECT count(*) INTO v_ref_rfq FROM public.rfq_items WHERE product_id = p_id;

  IF v_ref_orders > 0 OR v_ref_rfq > 0 THEN
    RAISE EXCEPTION 'Produk sudah direferensikan oleh pesanan atau RFQ. Nonaktifkan status aktifnya sebagai gantinya.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.products WHERE id = p_id;

  PERFORM public.log_admin_action(
    'product_deleted',
    'product',
    p_id::text,
    format('Menghapus produk %s (%s)', v_prod.name, v_prod.slug),
    jsonb_build_object('name', v_prod.name, 'slug', v_prod.slug),
    NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_product(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_product(uuid) TO authenticated;

-- 6. RPC admin_adjust_stock(p_product_id, p_kind, p_delta, p_reason)
CREATE OR REPLACE FUNCTION public.admin_adjust_stock(
  p_product_id uuid,
  p_kind text,
  p_delta integer,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_prod public.products;
  v_rental public.rental_items;
  v_clean_reason text;
  v_old_val integer;
  v_new_val integer;
  v_mov public.stock_movements;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());

  IF p_kind NOT IN ('sale', 'rental') THEN
    RAISE EXCEPTION 'Jenis stok harus sale atau rental.' USING ERRCODE = 'P0001';
  END IF;

  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Perubahan stok (delta) tidak boleh nol.' USING ERRCODE = 'P0001';
  END IF;

  v_clean_reason := trim(COALESCE(p_reason, ''));
  IF char_length(v_clean_reason) < 3 OR char_length(v_clean_reason) > 300 THEN
    RAISE EXCEPTION 'Alasan penyesuaian stok wajib diisi (3–300 karakter).' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF p_kind = 'sale' THEN
    v_old_val := v_prod.stock_sale;
    v_new_val := v_old_val + p_delta;
    IF v_new_val < 0 THEN
      RAISE EXCEPTION 'Penyesuaian ditolak: stok jual tidak boleh negatif (% -> %).', v_old_val, v_new_val USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.products
    SET stock_sale = v_new_val, updated_at = now()
    WHERE id = p_product_id;
  ELSE
    SELECT * INTO v_rental FROM public.rental_items WHERE product_id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Data sewa (rental_items) untuk produk ini belum ada.' USING ERRCODE = 'P0001';
    END IF;

    v_old_val := v_rental.stock_available;
    v_new_val := v_old_val + p_delta;
    IF v_new_val < 0 OR v_new_val > v_rental.stock_total THEN
      RAISE EXCEPTION 'Penyesuaian ditolak: stok sewa tersedia (%) harus antara 0 hingga stok total (%).', v_new_val, v_rental.stock_total
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.rental_items
    SET stock_available = v_new_val, updated_at = now()
    WHERE product_id = p_product_id;
  END IF;

  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id)
  VALUES (p_product_id, p_kind, p_delta, v_clean_reason, v_uid)
  RETURNING * INTO v_mov;

  PERFORM public.log_admin_action(
    'stock_adjusted',
    'product',
    p_product_id::text,
    format('Penyesuaian stok %s (%s): %s -> %s (%s)', p_kind, v_prod.name, v_old_val, v_new_val, v_clean_reason),
    jsonb_build_object('kind', p_kind, 'stock', v_old_val),
    jsonb_build_object('kind', p_kind, 'stock', v_new_val, 'delta', p_delta, 'reason', v_clean_reason)
  );

  RETURN jsonb_build_object(
    'movement_id', v_mov.id,
    'kind', p_kind,
    'old_stock', v_old_val,
    'new_stock', v_new_val
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_stock(uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_stock(uuid, text, integer, text) TO authenticated;

-- 7. Ketatkan bucket product-images (maks 5 MB, JPG/PNG/WEBP)
UPDATE storage.buckets
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'product-images';
