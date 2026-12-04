-- =============================================================================
-- Migration 0006: Service Tickets, Ticket Events & Warranties
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Enum status tiket servis
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'ticket_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.ticket_status AS ENUM (
      'open',
      'diagnosing',
      'waiting_parts',
      'repairing',
      'done',
      'closed'
    );
  END IF;
END
$$;

-- 2. Sequence & generator nomor tiket servis otomatis (contoh: SRV-2026-000001)
CREATE SEQUENCE IF NOT EXISTS public.ticket_number_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS text
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT 'SRV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.ticket_number_seq')::text, 6, '0');
$$;

-- 3. Tabel service_tickets
CREATE TABLE IF NOT EXISTS public.service_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  ticket_number text NOT NULL UNIQUE DEFAULT public.generate_ticket_number(),
  device_type text NOT NULL,
  brand text NOT NULL,
  serial_number text,
  issue_description text NOT NULL,
  status public.ticket_status NOT NULL DEFAULT 'open',
  images text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.service_tickets IS 'Tiket permintaan servis perangkat pelanggan V-com.';

CREATE INDEX IF NOT EXISTS idx_service_tickets_user_id ON public.service_tickets (user_id);
CREATE INDEX IF NOT EXISTS idx_service_tickets_status ON public.service_tickets (status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_service_tickets_updated_at'
  ) THEN
    CREATE TRIGGER set_service_tickets_updated_at
      BEFORE UPDATE ON public.service_tickets
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 4. Tabel ticket_events (riwayat progres tiket servis)
CREATE TABLE IF NOT EXISTS public.ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.service_tickets (id) ON DELETE CASCADE,
  status public.ticket_status NOT NULL,
  note text NOT NULL,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.ticket_events IS 'Log perubahan status dan catatan penanganan tiket servis.';

CREATE INDEX IF NOT EXISTS idx_ticket_events_ticket_id ON public.ticket_events (ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_events_created_by ON public.ticket_events (created_by);

-- 5. Tabel warranties (data garansi perangkat per nomor seri)
CREATE TABLE IF NOT EXISTS public.warranties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  serial_number text NOT NULL UNIQUE,
  order_id uuid REFERENCES public.orders (id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'claimed', 'void')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.warranties IS 'Data garansi perangkat berdasarkan nomor seri unik.';

CREATE INDEX IF NOT EXISTS idx_warranties_product_id ON public.warranties (product_id);
CREATE INDEX IF NOT EXISTS idx_warranties_order_id ON public.warranties (order_id);
CREATE INDEX IF NOT EXISTS idx_warranties_user_id ON public.warranties (user_id);
CREATE INDEX IF NOT EXISTS idx_warranties_serial_number ON public.warranties (serial_number);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_warranties_updated_at'
  ) THEN
    CREATE TRIGGER set_warranties_updated_at
      BEFORE UPDATE ON public.warranties
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;
