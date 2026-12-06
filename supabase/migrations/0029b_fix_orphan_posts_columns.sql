-- =============================================================================
-- Migration 0029b: Fix posts column names in admin_list_orphan_files (cover_image_path, content_md)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_list_orphan_files(
  p_bucket text,
  p_min_age_hours integer DEFAULT 24
)
RETURNS TABLE (
  object_path text,
  size_bytes bigint,
  age_hours numeric,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_min_hours integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  IF p_bucket NOT IN (
    'product-images',
    'blog-images',
    'rfq-documents',
    'service-photos',
    'payment-proofs'
  ) THEN
    RAISE EXCEPTION 'Bucket tidak diizinkan: %', p_bucket USING ERRCODE = '22023';
  END IF;

  v_min_hours := GREATEST(COALESCE(p_min_age_hours, 24), 0);

  RETURN QUERY
  SELECT
    o.name::text AS object_path,
    COALESCE((o.metadata ->> 'size')::bigint, 0) AS size_bytes,
    ROUND(EXTRACT(EPOCH FROM (now() - o.created_at)) / 3600.0, 2) AS age_hours,
    o.created_at
  FROM storage.objects o
  WHERE o.bucket_id = p_bucket
    AND o.created_at <= now() - make_interval(hours => v_min_hours)
    AND CASE p_bucket
      WHEN 'product-images' THEN NOT EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.images IS NOT NULL AND p.images::text LIKE '%' || o.name || '%'
      )
      WHEN 'blog-images' THEN NOT EXISTS (
        SELECT 1 FROM public.posts bp
        WHERE (bp.cover_image_path IS NOT NULL AND bp.cover_image_path LIKE '%' || o.name || '%')
           OR (bp.content_md IS NOT NULL AND bp.content_md LIKE '%' || o.name || '%')
      )
      WHEN 'rfq-documents' THEN NOT EXISTS (
        SELECT 1 FROM public.rfq r
        WHERE r.documents IS NOT NULL AND r.documents::text LIKE '%' || o.name || '%'
      )
      WHEN 'service-photos' THEN NOT EXISTS (
        SELECT 1 FROM public.service_tickets st
        WHERE st.photos IS NOT NULL AND st.photos::text LIKE '%' || o.name || '%'
      )
      WHEN 'payment-proofs' THEN NOT EXISTS (
        SELECT 1 FROM public.orders ord
        WHERE ord.payment_proof_path = o.name
      )
      ELSE false
    END
  ORDER BY o.created_at ASC
  LIMIT 200;
END;
$$;
