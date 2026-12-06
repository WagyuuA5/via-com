-- =============================================================================
-- Migration 0016: Blog Posts & Public blog-images Bucket
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  locale text NOT NULL DEFAULT 'id' CHECK (locale IN ('id', 'en')),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 140),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 5 AND 180),
  excerpt text NOT NULL CHECK (char_length(trim(excerpt)) BETWEEN 10 AND 400),
  content_md text NOT NULL CHECK (char_length(trim(content_md)) BETWEEN 20 AND 50000),
  cover_image_path text,
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at timestamptz,
  author_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  seo_title text CHECK (seo_title IS NULL OR char_length(trim(seo_title)) <= 120),
  seo_description text CHECK (seo_description IS NULL OR char_length(trim(seo_description)) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (locale, slug)
);

COMMENT ON TABLE public.posts IS 'Artikel blog per locale (id/en). Publik hanya membaca status published dan published_at <= now().';

CREATE INDEX IF NOT EXISTS idx_posts_locale_status_pub
  ON public.posts (locale, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author_id
  ON public.posts (author_id);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'posts' AND policyname = 'posts_select_published_anon') THEN
    CREATE POLICY posts_select_published_anon ON public.posts
      FOR SELECT TO anon
      USING (status = 'published' AND published_at IS NOT NULL AND published_at <= now());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'posts' AND policyname = 'posts_select_published_or_admin') THEN
    CREATE POLICY posts_select_published_or_admin ON public.posts
      FOR SELECT TO authenticated
      USING (
        (status = 'published' AND published_at IS NOT NULL AND published_at <= now())
        OR public.is_admin()
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'posts' AND policyname = 'posts_insert_admin_only') THEN
    CREATE POLICY posts_insert_admin_only ON public.posts
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'posts' AND policyname = 'posts_update_admin_only') THEN
    CREATE POLICY posts_update_admin_only ON public.posts
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'posts' AND policyname = 'posts_delete_admin_only') THEN
    CREATE POLICY posts_delete_admin_only ON public.posts
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- Storage bucket publik blog-images (baca publik, tulis hanya admin)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-images',
  'blog-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_select_public') THEN
    CREATE POLICY blog_images_select_public ON storage.objects
      FOR SELECT TO anon, authenticated
      USING (bucket_id = 'blog-images');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_insert_admin_only') THEN
    CREATE POLICY blog_images_insert_admin_only ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'blog-images' AND public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_update_admin_only') THEN
    CREATE POLICY blog_images_update_admin_only ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'blog-images' AND public.is_admin())
      WITH CHECK (bucket_id = 'blog-images' AND public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'blog_images_delete_admin_only') THEN
    CREATE POLICY blog_images_delete_admin_only ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'blog-images' AND public.is_admin());
  END IF;
END
$$;
