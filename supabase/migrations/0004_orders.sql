-- =============================================================================
-- Migration 0004: Addresses & Sales Orders (addresses, orders, order_items)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Enum status pesanan jual (B2C)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'order_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.order_status AS ENUM (
      'pending',
      'paid',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded'
    );
  END IF;
END
$$;

-- 2. Tabel addresses (alamat pengiriman pengguna)
CREATE TABLE IF NOT EXISTS public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  label text NOT NULL,
  recipient text NOT NULL,
  phone text NOT NULL,
  street text NOT NULL,
  district text NOT NULL,
  city text NOT NULL,
  province text NOT NULL,
  postal_code text NOT NULL,
  latitude double precision,
  longitude double precision,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.addresses IS 'Daftar alamat pengiriman milik pengguna V-com.';

CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON public.addresses (user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_addresses_updated_at'
  ) THEN
    CREATE TRIGGER set_addresses_updated_at
      BEFORE UPDATE ON public.addresses
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 3. Sequence & generator nomor pesanan otomatis (contoh: ORD-2026-000001)
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT 'ORD-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
$$;

-- 4. Tabel orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  order_number text NOT NULL UNIQUE DEFAULT public.generate_order_number(),
  status public.order_status NOT NULL DEFAULT 'pending',
  subtotal numeric(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  shipping_fee numeric(14, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  address_id uuid REFERENCES public.addresses (id) ON DELETE SET NULL,
  payment_status text NOT NULL DEFAULT 'unpaid',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.orders IS 'Pesanan pembelian perangkat laptop/PC (B2C) di V-com.';

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_address_id ON public.orders (address_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_orders_updated_at'
  ) THEN
    CREATE TRIGGER set_orders_updated_at
      BEFORE UPDATE ON public.orders
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 5. Tabel order_items (snapshot nama & harga saat checkout)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  name_snapshot text NOT NULL,
  price_snapshot numeric(14, 2) NOT NULL CHECK (price_snapshot >= 0),
  qty integer NOT NULL CHECK (qty >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.order_items IS 'Item produk dalam pesanan jual beserta snapshot harga & nama.';

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items (product_id);
