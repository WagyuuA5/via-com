-- ==========================================================================
-- Migration 0038: Konten Dwibahasa Produk & Kategori (Fase 13C)
-- Target Supabase project: v-com-id (xxygmrowmxiutzynbojl)
-- Menambah kolom opsional EN pada products & categories, memperbarui
-- admin_upsert_product(jsonb) dengan SIGNATURE SAMA, serta menambah
-- admin_set_category_name_en(uuid, text).
-- ==========================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS name_en text,
  ADD COLUMN IF NOT EXISTS description_en text;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_name_en_len_chk,
  ADD CONSTRAINT products_name_en_len_chk
    CHECK (name_en IS NULL OR (char_length(trim(name_en)) >= 2 AND char_length(trim(name_en)) <= 180));

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_description_en_len_chk,
  ADD CONSTRAINT products_description_en_len_chk
    CHECK (description_en IS NULL OR char_length(trim(description_en)) <= 5000);

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS name_en text;

ALTER TABLE public.categories
  DROP CONSTRAINT IF EXISTS categories_name_en_len_chk,
  ADD CONSTRAINT categories_name_en_len_chk
    CHECK (name_en IS NULL OR (char_length(trim(name_en)) >= 2 AND char_length(trim(name_en)) <= 100));

-- Perbarui admin_upsert_product(p jsonb) dengan SIGNATURE YANG SAMA
CREATE OR REPLACE FUNCTION public.admin_upsert_product(p jsonb)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_name text;
  v_name_en text;
  v_slug text;
  v_brand text;
  v_category_id uuid;
  v_description text;
  v_description_en text;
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
  v_name_en := NULLIF(trim(COALESCE(p ->> 'name_en', '')), '');
  v_slug := lower(trim(COALESCE(p ->> 'slug', '')));
  v_brand := trim(COALESCE(p ->> 'brand', ''));
  v_category_id := NULLIF(trim(COALESCE(p ->> 'category_id', '')), '')::uuid;
  v_description := NULLIF(trim(COALESCE(p ->> 'description', '')), '');
  v_description_en := NULLIF(trim(COALESCE(p ->> 'description_en', '')), '');
  v_specs := COALESCE(p -> 'specs', '{}'::jsonb);
  v_is_for_sale := COALESCE((p ->> 'is_for_sale')::boolean, false);
  v_sale_price := NULLIF(trim(COALESCE(p ->> 'sale_price', '')), '')::numeric(14, 2);
  v_stock_sale := COALESCE((p ->> 'stock_sale')::integer, 0);
  v_is_for_rent := COALESCE((p ->> 'is_for_rent')::boolean, false);
  v_is_active := COALESCE((p ->> 'is_active')::boolean, true);

  IF char_length(v_name) < 2 OR char_length(v_name) > 180 THEN
    RAISE EXCEPTION 'Nama produk harus antara 2 hingga 180 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF v_name_en IS NOT NULL AND (char_length(v_name_en) < 2 OR char_length(v_name_en) > 180) THEN
    RAISE EXCEPTION 'Nama produk (EN) harus antara 2 hingga 180 karakter.' USING ERRCODE = 'P0001';
  END IF;

  IF v_description_en IS NOT NULL AND char_length(v_description_en) > 5000 THEN
    RAISE EXCEPTION 'Deskripsi produk (EN) maksimal 5000 karakter.' USING ERRCODE = 'P0001';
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
      category_id, slug, name, name_en, brand, description, description_en,
      specs, images, is_for_sale, is_for_rent, sale_price, stock_sale, is_active
    )
    VALUES (
      v_category_id, v_slug, v_name, v_name_en, v_brand, v_description, v_description_en,
      v_specs, v_images, v_is_for_sale, v_is_for_rent, v_sale_price, v_stock_sale, v_is_active
    )
    RETURNING * INTO v_prod;
  ELSE
    SELECT jsonb_build_object(
      'name', name, 'name_en', name_en, 'slug', slug, 'is_active', is_active,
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
        name_en = v_name_en,
        brand = v_brand,
        description = v_description,
        description_en = v_description_en,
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
      'name', v_prod.name, 'name_en', v_prod.name_en, 'slug', v_prod.slug, 'is_active', v_prod.is_active,
      'is_for_sale', v_prod.is_for_sale, 'is_for_rent', v_prod.is_for_rent,
      'sale_price', v_prod.sale_price, 'stock_sale', v_prod.stock_sale
    )
  );

  RETURN v_prod;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_product(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_product(jsonb) TO authenticated;

-- RPC pendamping untuk menyimpan terjemahan EN kategori tanpa mengubah signature admin_upsert_category
CREATE OR REPLACE FUNCTION public.admin_set_category_name_en(
  p_id uuid,
  p_name_en text DEFAULT NULL
)
RETURNS public.categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean text;
  v_before jsonb;
  v_cat public.categories;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_clean := NULLIF(trim(COALESCE(p_name_en, '')), '');
  IF v_clean IS NOT NULL AND (char_length(v_clean) < 2 OR char_length(v_clean) > 100) THEN
    RAISE EXCEPTION 'Nama kategori (EN) harus antara 2 hingga 100 karakter.' USING ERRCODE = 'P0001';
  END IF;

  SELECT jsonb_build_object('name', name, 'name_en', name_en)
  INTO v_before
  FROM public.categories WHERE id = p_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.categories
  SET name_en = v_clean, updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_cat;

  PERFORM public.log_admin_action(
    'category_updated',
    'category',
    v_cat.id::text,
    format('Memperbarui nama EN kategori %s', v_cat.name),
    v_before,
    jsonb_build_object('name', v_cat.name, 'name_en', v_cat.name_en)
  );

  RETURN v_cat;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_category_name_en(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_category_name_en(uuid, text) TO authenticated;
