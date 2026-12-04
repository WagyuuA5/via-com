-- =============================================================================
-- Migration 0003: RFQ Corporate Rental (rfq, rfq_items, nomor otomatis)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Enum status RFQ
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'rfq_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.rfq_status AS ENUM (
      'draft',
      'submitted',
      'quoted',
      'negotiating',
      'accepted',
      'rejected',
      'cancelled',
      'expired'
    );
  END IF;
END
$$;

-- 2. Sequence & generator nomor referensi RFQ otomatis (contoh: RFQ-2026-000001)
CREATE SEQUENCE IF NOT EXISTS public.rfq_number_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_rfq_number()
RETURNS text
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT 'RFQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.rfq_number_seq')::text, 6, '0');
$$;

-- 3. Tabel rfq
CREATE TABLE IF NOT EXISTS public.rfq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_number text NOT NULL UNIQUE DEFAULT public.generate_rfq_number(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status public.rfq_status NOT NULL DEFAULT 'draft',
  company_name text NOT NULL,
  contact_name text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text NOT NULL,
  delivery_address text NOT NULL,
  city text NOT NULL,
  start_date date,
  duration_days integer NOT NULL DEFAULT 30 CHECK (duration_days >= 1),
  notes text,
  quoted_total numeric(14, 2) CHECK (quoted_total IS NULL OR quoted_total >= 0),
  quote_valid_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rfq IS 'Permintaan penawaran sewa korporat (B2B Request for Quotation).';

CREATE INDEX IF NOT EXISTS idx_rfq_user_id ON public.rfq (user_id);
CREATE INDEX IF NOT EXISTS idx_rfq_status ON public.rfq (status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_rfq_updated_at'
  ) THEN
    CREATE TRIGGER set_rfq_updated_at
      BEFORE UPDATE ON public.rfq
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 4. Tabel rfq_items
CREATE TABLE IF NOT EXISTS public.rfq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES public.rfq (id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity >= 1),
  unit_price_quoted numeric(14, 2) CHECK (unit_price_quoted IS NULL OR unit_price_quoted >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rfq_items IS 'Daftar unit produk yang diminta dalam satu dokumen RFQ.';

CREATE INDEX IF NOT EXISTS idx_rfq_items_rfq_id ON public.rfq_items (rfq_id);
CREATE INDEX IF NOT EXISTS idx_rfq_items_product_id ON public.rfq_items (product_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_rfq_items_updated_at'
  ) THEN
    CREATE TRIGGER set_rfq_items_updated_at
      BEFORE UPDATE ON public.rfq_items
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;
