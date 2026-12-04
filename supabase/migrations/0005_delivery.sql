-- =============================================================================
-- Migration 0005: Delivery Zones (Jabodetabek)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city text NOT NULL,
  district text NOT NULL,
  province text NOT NULL,
  base_fee numeric(14, 2) NOT NULL DEFAULT 0 CHECK (base_fee >= 0),
  per_km_fee numeric(14, 2) CHECK (per_km_fee IS NULL OR per_km_fee >= 0),
  eta_days_min integer NOT NULL DEFAULT 1 CHECK (eta_days_min >= 0),
  eta_days_max integer NOT NULL DEFAULT 2 CHECK (eta_days_max >= eta_days_min),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city, district)
);

COMMENT ON TABLE public.delivery_zones IS 'Zona jangkauan pengantaran dan estimasi ongkir V-com area Jabodetabek.';

CREATE INDEX IF NOT EXISTS idx_delivery_zones_city_district
  ON public.delivery_zones (city, district);
CREATE INDEX IF NOT EXISTS idx_delivery_zones_is_active
  ON public.delivery_zones (is_active);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_delivery_zones_updated_at'
  ) THEN
    CREATE TRIGGER set_delivery_zones_updated_at
      BEFORE UPDATE ON public.delivery_zones
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;
