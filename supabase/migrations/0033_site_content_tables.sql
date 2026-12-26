-- =============================================================================
-- Migration 0033: Tabel Konten Situs (11C), Produk Unggulan & Bucket site-assets
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.site_content_blocks (
  key text NOT NULL CHECK (key IN ('home_hero', 'announcement_bar')),
  locale text NOT NULL CHECK (locale IN ('id', 'en')),
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, locale)
);
CREATE INDEX IF NOT EXISTS idx_site_content_blocks_updated_by ON public.site_content_blocks (updated_by);
ALTER TABLE public.site_content_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_content_blocks_select ON public.site_content_blocks;
CREATE POLICY site_content_blocks_select
  ON public.site_content_blocks
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR key = 'home_hero'
    OR (
      key = 'announcement_bar'
      AND COALESCE((value ->> 'enabled')::boolean, false) = true
      AND (NULLIF(value ->> 'starts_at', '') IS NULL OR (value ->> 'starts_at')::timestamptz <= now())
      AND (NULLIF(value ->> 'ends_at', '') IS NULL OR (value ->> 'ends_at')::timestamptz >= now())
    )
  );

CREATE TABLE IF NOT EXISTS public.faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_key text NOT NULL CHECK (group_key IN ('home', 'delivery', 'service', 'warranty', 'rental')),
  locale text NOT NULL CHECK (locale IN ('id', 'en')),
  question text NOT NULL CHECK (char_length(trim(question)) BETWEEN 5 AND 240),
  answer text NOT NULL CHECK (char_length(trim(answer)) BETWEEN 5 AND 2000),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_faqs_group_locale_order ON public.faqs (group_key, locale, sort_order, created_at);
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS faqs_select ON public.faqs;
CREATE POLICY faqs_select
  ON public.faqs
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.client_logos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  logo_path text NOT NULL CHECK (char_length(trim(logo_path)) BETWEEN 3 AND 300),
  url text CHECK (url IS NULL OR (char_length(trim(url)) BETWEEN 8 AND 300 AND url ~ '^https?://')),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_client_logos_active_order ON public.client_logos (is_active, sort_order, created_at);
ALTER TABLE public.client_logos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_logos_select ON public.client_logos;
CREATE POLICY client_logos_select
  ON public.client_logos
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  locale text NOT NULL CHECK (locale IN ('id', 'en')),
  quote text NOT NULL CHECK (char_length(trim(quote)) BETWEEN 10 AND 600),
  author_name text NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 2 AND 100),
  author_role text NOT NULL DEFAULT '' CHECK (char_length(author_role) <= 100),
  company text NOT NULL DEFAULT '' CHECK (char_length(company) <= 120),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
  is_active boolean NOT NULL DEFAULT false,
  consent_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT testimonials_active_requires_consent CHECK (NOT is_active OR consent_confirmed = true)
);
CREATE INDEX IF NOT EXISTS idx_testimonials_locale_active_order ON public.testimonials (locale, is_active, sort_order, created_at);
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS testimonials_select ON public.testimonials;
CREATE POLICY testimonials_select
  ON public.testimonials
  FOR SELECT
  TO anon, authenticated
  USING ((is_active = true AND consent_confirmed = true) OR public.is_admin());

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS featured_order integer CHECK (featured_order IS NULL OR featured_order BETWEEN 0 AND 999);
CREATE INDEX IF NOT EXISTS idx_products_featured_active
  ON public.products (featured_order NULLS LAST, created_at DESC)
  WHERE is_featured = true AND is_active = true;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('site-assets', 'site-assets', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS site_assets_public_read ON storage.objects;
CREATE POLICY site_assets_public_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'site-assets');

DROP POLICY IF EXISTS site_assets_admin_insert ON storage.objects;
CREATE POLICY site_assets_admin_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());

DROP POLICY IF EXISTS site_assets_admin_update ON storage.objects;
CREATE POLICY site_assets_admin_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'site-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());

DROP POLICY IF EXISTS site_assets_admin_delete ON storage.objects;
CREATE POLICY site_assets_admin_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'site-assets' AND public.is_admin());
