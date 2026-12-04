-- =============================================================================
-- Migration 0009: Catalog Filter & Sort Indexes
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_products_active_rent_created
  ON public.products (is_active, is_for_rent, created_at DESC)
  WHERE is_active = true AND is_for_rent = true;

CREATE INDEX IF NOT EXISTS idx_products_active_sale_price
  ON public.products (is_active, is_for_sale, sale_price)
  WHERE is_active = true AND is_for_sale = true;

CREATE INDEX IF NOT EXISTS idx_products_brand_trgm
  ON public.products USING gin (brand extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_rental_items_price_month
  ON public.rental_items (price_per_month, stock_available);
