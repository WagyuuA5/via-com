-- =============================================================================
-- Migration 0007: Row Level Security (RLS), Public Warranty RPC & Storage Buckets
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Aktifkan RLS di SEMUA tabel public
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rfq ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rfq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warranties ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Policies: profiles
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_select_own_or_admin') THEN
    CREATE POLICY profiles_select_own_or_admin ON public.profiles
      FOR SELECT TO authenticated
      USING (id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_update_own_or_admin') THEN
    CREATE POLICY profiles_update_own_or_admin ON public.profiles
      FOR UPDATE TO authenticated
      USING (id = (SELECT auth.uid()) OR public.is_admin())
      WITH CHECK (id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_insert_admin_only') THEN
    CREATE POLICY profiles_insert_admin_only ON public.profiles
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_delete_admin_only') THEN
    CREATE POLICY profiles_delete_admin_only ON public.profiles
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 3. Policies: categories, products, rental_items (baca publik aktif, tulis admin)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  -- categories
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories' AND policyname = 'categories_select_active_anon') THEN
    CREATE POLICY categories_select_active_anon ON public.categories
      FOR SELECT TO anon
      USING (is_active = true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories' AND policyname = 'categories_select_active_or_admin') THEN
    CREATE POLICY categories_select_active_or_admin ON public.categories
      FOR SELECT TO authenticated
      USING (is_active = true OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories' AND policyname = 'categories_insert_admin_only') THEN
    CREATE POLICY categories_insert_admin_only ON public.categories
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories' AND policyname = 'categories_update_admin_only') THEN
    CREATE POLICY categories_update_admin_only ON public.categories
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories' AND policyname = 'categories_delete_admin_only') THEN
    CREATE POLICY categories_delete_admin_only ON public.categories
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;

  -- products
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_select_active_anon') THEN
    CREATE POLICY products_select_active_anon ON public.products
      FOR SELECT TO anon
      USING (is_active = true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_select_active_or_admin') THEN
    CREATE POLICY products_select_active_or_admin ON public.products
      FOR SELECT TO authenticated
      USING (is_active = true OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_insert_admin_only') THEN
    CREATE POLICY products_insert_admin_only ON public.products
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_update_admin_only') THEN
    CREATE POLICY products_update_admin_only ON public.products
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_delete_admin_only') THEN
    CREATE POLICY products_delete_admin_only ON public.products
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;

  -- rental_items
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rental_items' AND policyname = 'rental_items_select_active_anon') THEN
    CREATE POLICY rental_items_select_active_anon ON public.rental_items
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1
          FROM public.products p
          WHERE p.id = rental_items.product_id
            AND p.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rental_items' AND policyname = 'rental_items_select_active_or_admin') THEN
    CREATE POLICY rental_items_select_active_or_admin ON public.rental_items
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1
          FROM public.products p
          WHERE p.id = rental_items.product_id
            AND p.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rental_items' AND policyname = 'rental_items_insert_admin_only') THEN
    CREATE POLICY rental_items_insert_admin_only ON public.rental_items
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rental_items' AND policyname = 'rental_items_update_admin_only') THEN
    CREATE POLICY rental_items_update_admin_only ON public.rental_items
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rental_items' AND policyname = 'rental_items_delete_admin_only') THEN
    CREATE POLICY rental_items_delete_admin_only ON public.rental_items
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 4. Policies: rfq & rfq_items (user hanya milik sendiri, admin penuh)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq' AND policyname = 'rfq_select_own_or_admin') THEN
    CREATE POLICY rfq_select_own_or_admin ON public.rfq
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq' AND policyname = 'rfq_insert_own_or_admin') THEN
    CREATE POLICY rfq_insert_own_or_admin ON public.rfq
      FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq' AND policyname = 'rfq_update_own_or_admin') THEN
    CREATE POLICY rfq_update_own_or_admin ON public.rfq
      FOR UPDATE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin())
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq' AND policyname = 'rfq_delete_own_or_admin') THEN
    CREATE POLICY rfq_delete_own_or_admin ON public.rfq
      FOR DELETE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  -- rfq_items
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_items' AND policyname = 'rfq_items_select_own_or_admin') THEN
    CREATE POLICY rfq_items_select_own_or_admin ON public.rfq_items
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_items.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_items' AND policyname = 'rfq_items_insert_own_or_admin') THEN
    CREATE POLICY rfq_items_insert_own_or_admin ON public.rfq_items
      FOR INSERT TO authenticated
      WITH CHECK (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_items.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_items' AND policyname = 'rfq_items_update_own_or_admin') THEN
    CREATE POLICY rfq_items_update_own_or_admin ON public.rfq_items
      FOR UPDATE TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_items.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      )
      WITH CHECK (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_items.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rfq_items' AND policyname = 'rfq_items_delete_own_or_admin') THEN
    CREATE POLICY rfq_items_delete_own_or_admin ON public.rfq_items
      FOR DELETE TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.rfq r
          WHERE r.id = rfq_items.rfq_id AND r.user_id = (SELECT auth.uid())
        )
      );
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 5. Policies: addresses, orders, order_items
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  -- addresses
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'addresses' AND policyname = 'addresses_select_own_or_admin') THEN
    CREATE POLICY addresses_select_own_or_admin ON public.addresses
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'addresses' AND policyname = 'addresses_insert_own_or_admin') THEN
    CREATE POLICY addresses_insert_own_or_admin ON public.addresses
      FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'addresses' AND policyname = 'addresses_update_own_or_admin') THEN
    CREATE POLICY addresses_update_own_or_admin ON public.addresses
      FOR UPDATE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin())
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'addresses' AND policyname = 'addresses_delete_own_or_admin') THEN
    CREATE POLICY addresses_delete_own_or_admin ON public.addresses
      FOR DELETE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  -- orders
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'orders_select_own_or_admin') THEN
    CREATE POLICY orders_select_own_or_admin ON public.orders
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'orders_insert_own_or_admin') THEN
    CREATE POLICY orders_insert_own_or_admin ON public.orders
      FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'orders_update_own_or_admin') THEN
    CREATE POLICY orders_update_own_or_admin ON public.orders
      FOR UPDATE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin())
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'orders_delete_admin_only') THEN
    CREATE POLICY orders_delete_admin_only ON public.orders
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;

  -- order_items
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'order_items_select_own_or_admin') THEN
    CREATE POLICY order_items_select_own_or_admin ON public.order_items
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'order_items_insert_own_or_admin') THEN
    CREATE POLICY order_items_insert_own_or_admin ON public.order_items
      FOR INSERT TO authenticated
      WITH CHECK (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'order_items_update_admin_only') THEN
    CREATE POLICY order_items_update_admin_only ON public.order_items
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'order_items_delete_admin_only') THEN
    CREATE POLICY order_items_delete_admin_only ON public.order_items
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 6. Policies: delivery_zones (baca publik aktif, tulis admin)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'delivery_zones' AND policyname = 'delivery_zones_select_active_anon') THEN
    CREATE POLICY delivery_zones_select_active_anon ON public.delivery_zones
      FOR SELECT TO anon
      USING (is_active = true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'delivery_zones' AND policyname = 'delivery_zones_select_active_or_admin') THEN
    CREATE POLICY delivery_zones_select_active_or_admin ON public.delivery_zones
      FOR SELECT TO authenticated
      USING (is_active = true OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'delivery_zones' AND policyname = 'delivery_zones_insert_admin_only') THEN
    CREATE POLICY delivery_zones_insert_admin_only ON public.delivery_zones
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'delivery_zones' AND policyname = 'delivery_zones_update_admin_only') THEN
    CREATE POLICY delivery_zones_update_admin_only ON public.delivery_zones
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'delivery_zones' AND policyname = 'delivery_zones_delete_admin_only') THEN
    CREATE POLICY delivery_zones_delete_admin_only ON public.delivery_zones
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 7. Policies: service_tickets, ticket_events, warranties
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  -- service_tickets
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_tickets' AND policyname = 'service_tickets_select_own_or_admin') THEN
    CREATE POLICY service_tickets_select_own_or_admin ON public.service_tickets
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_tickets' AND policyname = 'service_tickets_insert_own_or_admin') THEN
    CREATE POLICY service_tickets_insert_own_or_admin ON public.service_tickets
      FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_tickets' AND policyname = 'service_tickets_update_own_or_admin') THEN
    CREATE POLICY service_tickets_update_own_or_admin ON public.service_tickets
      FOR UPDATE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin())
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_tickets' AND policyname = 'service_tickets_delete_admin_only') THEN
    CREATE POLICY service_tickets_delete_admin_only ON public.service_tickets
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;

  -- ticket_events
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ticket_events' AND policyname = 'ticket_events_select_own_or_admin') THEN
    CREATE POLICY ticket_events_select_own_or_admin ON public.ticket_events
      FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.service_tickets st
          WHERE st.id = ticket_events.ticket_id AND st.user_id = (SELECT auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ticket_events' AND policyname = 'ticket_events_insert_own_or_admin') THEN
    CREATE POLICY ticket_events_insert_own_or_admin ON public.ticket_events
      FOR INSERT TO authenticated
      WITH CHECK (
        public.is_admin()
        OR (
          created_by = (SELECT auth.uid())
          AND EXISTS (
            SELECT 1 FROM public.service_tickets st
            WHERE st.id = ticket_events.ticket_id AND st.user_id = (SELECT auth.uid())
          )
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ticket_events' AND policyname = 'ticket_events_update_admin_only') THEN
    CREATE POLICY ticket_events_update_admin_only ON public.ticket_events
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ticket_events' AND policyname = 'ticket_events_delete_admin_only') THEN
    CREATE POLICY ticket_events_delete_admin_only ON public.ticket_events
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;

  -- warranties
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'warranties' AND policyname = 'warranties_select_own_or_admin') THEN
    CREATE POLICY warranties_select_own_or_admin ON public.warranties
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'warranties' AND policyname = 'warranties_insert_admin_only') THEN
    CREATE POLICY warranties_insert_admin_only ON public.warranties
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'warranties' AND policyname = 'warranties_update_admin_only') THEN
    CREATE POLICY warranties_update_admin_only ON public.warranties
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'warranties' AND policyname = 'warranties_delete_admin_only') THEN
    CREATE POLICY warranties_delete_admin_only ON public.warranties
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 8. Fungsi RPC Publik Terbatas: Cek Garansi berdasarkan Nomor Seri
--    Hanya mengembalikan status, end_date, dan is_valid (tanpa data pelanggan)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_warranty_by_serial(p_serial_number text)
RETURNS TABLE (
  serial_number text,
  status text,
  end_date date,
  is_valid boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    w.serial_number,
    w.status,
    w.end_date,
    (w.status = 'active' AND w.end_date >= CURRENT_DATE) AS is_valid
  FROM public.warranties w
  WHERE lower(w.serial_number) = lower(trim(p_serial_number))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.check_warranty_by_serial(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_warranty_by_serial(text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. Storage Buckets & Storage RLS Policies
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('product-images', 'product-images', true),
  ('rfq-documents', 'rfq-documents', false),
  ('service-photos', 'service-photos', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  -- product-images: baca publik, tulis hanya admin
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_public_select') THEN
    CREATE POLICY product_images_public_select ON storage.objects
      FOR SELECT TO anon, authenticated
      USING (bucket_id = 'product-images');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_admin_insert') THEN
    CREATE POLICY product_images_admin_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_admin_update') THEN
    CREATE POLICY product_images_admin_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'product-images' AND public.is_admin())
      WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_admin_delete') THEN
    CREATE POLICY product_images_admin_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'product-images' AND public.is_admin());
  END IF;

  -- rfq-documents: privat per folder user_id (atau admin)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'rfq_documents_select_own_or_admin') THEN
    CREATE POLICY rfq_documents_select_own_or_admin ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id = 'rfq-documents'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'rfq_documents_insert_own_or_admin') THEN
    CREATE POLICY rfq_documents_insert_own_or_admin ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'rfq-documents'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'rfq_documents_delete_own_or_admin') THEN
    CREATE POLICY rfq_documents_delete_own_or_admin ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'rfq-documents'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;

  -- service-photos: privat per folder user_id (atau admin)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'service_photos_select_own_or_admin') THEN
    CREATE POLICY service_photos_select_own_or_admin ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id = 'service-photos'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'service_photos_insert_own_or_admin') THEN
    CREATE POLICY service_photos_insert_own_or_admin ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'service-photos'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'service_photos_delete_own_or_admin') THEN
    CREATE POLICY service_photos_delete_own_or_admin ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'service-photos'
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR public.is_admin()
        )
      );
  END IF;
END
$$;
