-- =============================================================================
-- Migration 0002: Catalog (categories, products, rental_items)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Ekstensi pg_trgm di schema extensions untuk pencarian teks cepat pada nama produk
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 2. Tabel categories
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  parent_id uuid REFERENCES public.categories (id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.categories IS 'Kategori perangkat laptop, PC, workstation, dan aksesori V-com.';

CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories (slug);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories (parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_is_active ON public.categories (is_active);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_categories_updated_at'
  ) THEN
    CREATE TRIGGER set_categories_updated_at
      BEFORE UPDATE ON public.categories
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 3. Tabel products
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories (id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  brand text NOT NULL,
  description text,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  images text[] NOT NULL DEFAULT '{}'::text[],
  is_for_sale boolean NOT NULL DEFAULT false,
  is_for_rent boolean NOT NULL DEFAULT true,
  sale_price numeric(14, 2) CHECK (sale_price IS NULL OR sale_price >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.products IS 'Katalog produk sewa korporat (B2B) dan jual (B2C) V-com.';

CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products (slug);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products (is_active);
CREATE INDEX IF NOT EXISTS idx_products_name_trgm
  ON public.products USING gin (name extensions.gin_trgm_ops);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_products_updated_at'
  ) THEN
    CREATE TRIGGER set_products_updated_at
      BEFORE UPDATE ON public.products
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 4. Tabel rental_items (stok & harga sewa per produk)
CREATE TABLE IF NOT EXISTS public.rental_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES public.products (id) ON DELETE CASCADE,
  stock_total integer NOT NULL DEFAULT 0 CHECK (stock_total >= 0),
  stock_available integer NOT NULL DEFAULT 0 CHECK (stock_available >= 0 AND stock_available <= stock_total),
  price_per_day numeric(14, 2) NOT NULL DEFAULT 0 CHECK (price_per_day >= 0),
  price_per_month numeric(14, 2) NOT NULL DEFAULT 0 CHECK (price_per_month >= 0),
  min_qty integer NOT NULL DEFAULT 1 CHECK (min_qty >= 1),
  min_duration_days integer NOT NULL DEFAULT 1 CHECK (min_duration_days >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rental_items IS 'Detail ketersediaan stok dan tarif sewa harian/bulanan tiap produk.';

CREATE INDEX IF NOT EXISTS idx_rental_items_product_id ON public.rental_items (product_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_rental_items_updated_at'
  ) THEN
    CREATE TRIGGER set_rental_items_updated_at
      BEFORE UPDATE ON public.rental_items
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;
