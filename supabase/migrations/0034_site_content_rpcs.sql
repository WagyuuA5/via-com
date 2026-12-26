-- =============================================================================
-- Migration 0034: RPC Admin untuk Konten Situs (11C)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

ALTER TABLE public.faqs ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.client_logos ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE OR REPLACE FUNCTION public.admin_upsert_site_content_block(
  p_key text,
  p_locale text,
  p_value jsonb
)
RETURNS public.site_content_blocks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_before jsonb := NULL;
  v_row public.site_content_blocks;
  v_link text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_uid := (SELECT auth.uid());

  IF p_key NOT IN ('home_hero', 'announcement_bar') THEN
    RAISE EXCEPTION 'Kunci blok konten "%" tidak diizinkan.', COALESCE(p_key, '') USING ERRCODE = 'P0001';
  END IF;

  IF p_locale NOT IN ('id', 'en') THEN
    RAISE EXCEPTION 'Locale "%" tidak valid (harus id atau en).', COALESCE(p_locale, '') USING ERRCODE = 'P0001';
  END IF;

  IF p_value IS NULL OR jsonb_typeof(p_value) <> 'object' THEN
    RAISE EXCEPTION 'Nilai blok konten harus berupa objek JSON.' USING ERRCODE = 'P0001';
  END IF;

  IF p_key = 'home_hero' THEN
    IF COALESCE(char_length(trim(p_value ->> 'headline')), 0) NOT BETWEEN 5 AND 160 THEN
      RAISE EXCEPTION 'Headline hero harus 5-160 karakter.' USING ERRCODE = 'P0001';
    END IF;
    IF COALESCE(char_length(trim(p_value ->> 'subheadline')), 0) NOT BETWEEN 10 AND 400 THEN
      RAISE EXCEPTION 'Subheadline hero harus 10-400 karakter.' USING ERRCODE = 'P0001';
    END IF;
  ELSIF p_key = 'announcement_bar' THEN
    IF jsonb_typeof(p_value -> 'enabled') <> 'boolean' THEN
      RAISE EXCEPTION 'Field enabled pada announcement_bar harus boolean.' USING ERRCODE = 'P0001';
    END IF;
    IF (p_value ->> 'enabled')::boolean = true
       AND COALESCE(char_length(trim(p_value ->> 'text')), 0) NOT BETWEEN 3 AND 200 THEN
      RAISE EXCEPTION 'Teks banner pengumuman aktif harus 3-200 karakter.' USING ERRCODE = 'P0001';
    END IF;
    v_link := NULLIF(trim(COALESCE(p_value ->> 'link', '')), '');
    IF v_link IS NOT NULL AND v_link !~ '^(/|https?://)' THEN
      RAISE EXCEPTION 'Tautan banner harus diawali /, http://, atau https://.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT value INTO v_before
  FROM public.site_content_blocks
  WHERE key = p_key AND locale = p_locale;

  INSERT INTO public.site_content_blocks (key, locale, value, updated_by, updated_at)
  VALUES (p_key, p_locale, p_value, v_uid, now())
  ON CONFLICT (key, locale) DO UPDATE SET
    value = EXCLUDED.value,
    updated_by = v_uid,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'site_content_updated',
    'site_content_blocks',
    format('%s:%s', p_key, p_locale),
    format('Memperbarui konten situs %s (%s)', p_key, p_locale),
    v_before,
    p_value
  );

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_faq(
  p_id uuid,
  p_group_key text,
  p_locale text,
  p_question text,
  p_answer text,
  p_sort_order integer,
  p_is_active boolean
)
RETURNS public.faqs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb := NULL;
  v_row public.faqs;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.faqs (group_key, locale, question, answer, sort_order, is_active)
    VALUES (p_group_key, p_locale, trim(p_question), trim(p_answer), COALESCE(p_sort_order, 0), COALESCE(p_is_active, true))
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'faq_created',
      'faqs',
      v_row.id::text,
      format('Menambah FAQ grup %s (%s)', v_row.group_key, v_row.locale),
      NULL,
      to_jsonb(v_row)
    );
  ELSE
    SELECT to_jsonb(f) INTO v_before FROM public.faqs f WHERE f.id = p_id;
    IF v_before IS NULL THEN
      RAISE EXCEPTION 'FAQ tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.faqs SET
      group_key = p_group_key,
      locale = p_locale,
      question = trim(p_question),
      answer = trim(p_answer),
      sort_order = COALESCE(p_sort_order, 0),
      is_active = COALESCE(p_is_active, true),
      updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'faq_updated',
      'faqs',
      v_row.id::text,
      format('Memperbarui FAQ grup %s (%s)', v_row.group_key, v_row.locale),
      v_before,
      to_jsonb(v_row)
    );
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_archive_faq(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(f) INTO v_before FROM public.faqs f WHERE f.id = p_id AND f.archived_at IS NULL;
  IF v_before IS NULL THEN
    RAISE EXCEPTION 'FAQ tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.faqs SET is_active = false, archived_at = now(), updated_at = now() WHERE id = p_id;

  PERFORM public.log_admin_action(
    'faq_archived',
    'faqs',
    p_id::text,
    'Mengarsipkan item FAQ',
    v_before,
    NULL
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_client_logo(
  p_id uuid,
  p_name text,
  p_logo_path text,
  p_url text,
  p_sort_order integer,
  p_is_active boolean
)
RETURNS public.client_logos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb := NULL;
  v_row public.client_logos;
  v_url text := NULLIF(trim(COALESCE(p_url, '')), '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active)
    VALUES (trim(p_name), trim(p_logo_path), v_url, COALESCE(p_sort_order, 0), COALESCE(p_is_active, true))
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'client_logo_created',
      'client_logos',
      v_row.id::text,
      format('Menambah logo klien %s', v_row.name),
      NULL,
      to_jsonb(v_row)
    );
  ELSE
    SELECT to_jsonb(c) INTO v_before FROM public.client_logos c WHERE c.id = p_id;
    IF v_before IS NULL THEN
      RAISE EXCEPTION 'Logo klien tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.client_logos SET
      name = trim(p_name),
      logo_path = trim(p_logo_path),
      url = v_url,
      sort_order = COALESCE(p_sort_order, 0),
      is_active = COALESCE(p_is_active, true),
      updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'client_logo_updated',
      'client_logos',
      v_row.id::text,
      format('Memperbarui logo klien %s', v_row.name),
      v_before,
      to_jsonb(v_row)
    );
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_archive_client_logo(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(c) INTO v_before FROM public.client_logos c WHERE c.id = p_id AND c.archived_at IS NULL;
  IF v_before IS NULL THEN
    RAISE EXCEPTION 'Logo klien tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.client_logos SET is_active = false, archived_at = now(), updated_at = now() WHERE id = p_id;

  PERFORM public.log_admin_action(
    'client_logo_archived',
    'client_logos',
    p_id::text,
    'Mengarsipkan logo klien',
    v_before,
    NULL
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_testimonial(
  p_id uuid,
  p_locale text,
  p_quote text,
  p_author_name text,
  p_author_role text,
  p_company text,
  p_sort_order integer,
  p_is_active boolean,
  p_consent_confirmed boolean
)
RETURNS public.testimonials
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb := NULL;
  v_row public.testimonials;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_is_active, false) = true AND COALESCE(p_consent_confirmed, false) = false THEN
    RAISE EXCEPTION 'Testimoni tidak dapat diaktifkan tanpa konfirmasi persetujuan (consent_confirmed = true).' USING ERRCODE = 'P0001';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.testimonials (
      locale, quote, author_name, author_role, company, sort_order, is_active, consent_confirmed
    )
    VALUES (
      p_locale,
      trim(p_quote),
      trim(p_author_name),
      trim(COALESCE(p_author_role, '')),
      trim(COALESCE(p_company, '')),
      COALESCE(p_sort_order, 0),
      COALESCE(p_is_active, false),
      COALESCE(p_consent_confirmed, false)
    )
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'testimonial_created',
      'testimonials',
      v_row.id::text,
      format('Menambah testimoni %s (%s)', v_row.author_name, v_row.locale),
      NULL,
      to_jsonb(v_row)
    );
  ELSE
    SELECT to_jsonb(t) INTO v_before FROM public.testimonials t WHERE t.id = p_id;
    IF v_before IS NULL THEN
      RAISE EXCEPTION 'Testimoni tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.testimonials SET
      locale = p_locale,
      quote = trim(p_quote),
      author_name = trim(p_author_name),
      author_role = trim(COALESCE(p_author_role, '')),
      company = trim(COALESCE(p_company, '')),
      sort_order = COALESCE(p_sort_order, 0),
      is_active = COALESCE(p_is_active, false),
      consent_confirmed = COALESCE(p_consent_confirmed, false),
      updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_row;

    PERFORM public.log_admin_action(
      'testimonial_updated',
      'testimonials',
      v_row.id::text,
      format('Memperbarui testimoni %s (%s)', v_row.author_name, v_row.locale),
      v_before,
      to_jsonb(v_row)
    );
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_archive_testimonial(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(t) INTO v_before FROM public.testimonials t WHERE t.id = p_id AND t.archived_at IS NULL;
  IF v_before IS NULL THEN
    RAISE EXCEPTION 'Testimoni tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.testimonials SET is_active = false, archived_at = now(), updated_at = now() WHERE id = p_id;

  PERFORM public.log_admin_action(
    'testimonial_archived',
    'testimonials',
    p_id::text,
    'Mengarsipkan testimoni',
    v_before,
    NULL
  );

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_product_featured(
  p_product_id uuid,
  p_is_featured boolean,
  p_featured_order integer
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_before jsonb;
  v_row public.products;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: akses hanya untuk admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object('is_featured', is_featured, 'featured_order', featured_order)
  INTO v_before
  FROM public.products
  WHERE id = p_product_id;

  IF v_before IS NULL THEN
    RAISE EXCEPTION 'Produk tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.products SET
    is_featured = COALESCE(p_is_featured, false),
    featured_order = CASE WHEN COALESCE(p_is_featured, false) THEN p_featured_order ELSE NULL END,
    updated_at = now()
  WHERE id = p_product_id
  RETURNING * INTO v_row;

  PERFORM public.log_admin_action(
    'product_featured_updated',
    'products',
    p_product_id::text,
    format('Mengubah status produk unggulan %s -> %s', v_row.name, v_row.is_featured),
    v_before,
    jsonb_build_object('is_featured', v_row.is_featured, 'featured_order', v_row.featured_order)
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_site_content_block(text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_site_content_block(text, text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_upsert_faq(uuid, text, text, text, text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_faq(uuid, text, text, text, text, integer, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_archive_faq(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_archive_faq(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_upsert_client_logo(uuid, text, text, text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_client_logo(uuid, text, text, text, integer, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_archive_client_logo(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_archive_client_logo(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_upsert_testimonial(uuid, text, text, text, text, text, integer, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_testimonial(uuid, text, text, text, text, text, integer, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_archive_testimonial(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_archive_testimonial(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_product_featured(uuid, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_product_featured(uuid, boolean, integer) TO authenticated;
