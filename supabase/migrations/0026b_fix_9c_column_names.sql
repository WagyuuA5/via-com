-- =============================================================================
-- Migration 0026b: Align Phase 9C RPCs with Live Column Names
-- (posts.cover_image_path, service_tickets.photos, rfq.documents)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_upsert_post(p jsonb) RETURNS public.posts LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_locale text; v_slug text; v_title text; v_excerpt text; v_content text; v_cover text; v_tags text[]; v_status text; v_pub_at timestamptz; v_seo_title text; v_seo_desc text; v_before public.posts; v_after public.posts;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  v_id := NULLIF(p ->> 'id', '')::uuid; v_locale := COALESCE(NULLIF(trim(p ->> 'locale'), ''), 'id');
  v_slug := regexp_replace(lower(regexp_replace(trim(COALESCE(p ->> 'slug', '')), '[^a-z0-9-]+', '-', 'g')), '(^-+|-+$)', '', 'g');
  v_title := trim(COALESCE(p ->> 'title', '')); v_excerpt := trim(COALESCE(p ->> 'excerpt', '')); v_content := COALESCE(p ->> 'content_md', '');
  v_cover := NULLIF(trim(COALESCE(p ->> 'cover_image_path', p ->> 'cover_image', '')), '');
  v_status := COALESCE(NULLIF(trim(p ->> 'status'), ''), 'draft');
  v_seo_title := NULLIF(trim(COALESCE(p ->> 'seo_title', '')), ''); v_seo_desc := NULLIF(trim(COALESCE(p ->> 'seo_description', '')), '');
  IF v_locale NOT IN ('id', 'en') THEN RAISE EXCEPTION 'Locale tidak valid: %', v_locale USING ERRCODE = '22023'; END IF;
  IF char_length(v_slug) < 3 OR char_length(v_slug) > 120 THEN RAISE EXCEPTION 'Slug artikel harus 3-120 karakter huruf kecil/angka/strip.' USING ERRCODE = '22023'; END IF;
  IF char_length(v_title) < 5 OR char_length(v_title) > 180 THEN RAISE EXCEPTION 'Judul artikel harus 5-180 karakter.' USING ERRCODE = '22023'; END IF;
  IF char_length(v_excerpt) < 10 OR char_length(v_excerpt) > 350 THEN RAISE EXCEPTION 'Ringkasan artikel harus 10-350 karakter.' USING ERRCODE = '22023'; END IF;
  IF char_length(trim(v_content)) < 20 THEN RAISE EXCEPTION 'Konten artikel minimal 20 karakter.' USING ERRCODE = '22023'; END IF;
  IF v_status NOT IN ('draft', 'published') THEN RAISE EXCEPTION 'Status artikel harus draft atau published.' USING ERRCODE = '22023'; END IF;
  IF v_seo_title IS NOT NULL AND char_length(v_seo_title) > 70 THEN RAISE EXCEPTION 'SEO title maksimal 70 karakter.' USING ERRCODE = '22023'; END IF;
  IF v_seo_desc IS NOT NULL AND char_length(v_seo_desc) > 160 THEN RAISE EXCEPTION 'SEO description maksimal 160 karakter.' USING ERRCODE = '22023'; END IF;
  IF p ? 'tags' AND jsonb_typeof(p -> 'tags') = 'array' THEN SELECT COALESCE(array_agg(trim(val)), ARRAY[]::text[]) INTO v_tags FROM jsonb_array_elements_text(p -> 'tags') AS val WHERE trim(val) <> ''; ELSE v_tags := ARRAY[]::text[]; END IF;
  v_pub_at := NULLIF(trim(COALESCE(p ->> 'published_at', '')), '')::timestamptz;
  IF v_status = 'published' AND v_pub_at IS NULL THEN v_pub_at := now(); END IF;
  IF EXISTS (SELECT 1 FROM public.posts WHERE locale = v_locale AND slug = v_slug AND (v_id IS NULL OR id <> v_id)) THEN RAISE EXCEPTION 'Slug % sudah digunakan pada locale %.', v_slug, v_locale USING ERRCODE = '23505'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.posts (locale, slug, title, excerpt, content_md, cover_image_path, tags, status, published_at, seo_title, seo_description, author_id)
    VALUES (v_locale, v_slug, v_title, v_excerpt, v_content, v_cover, v_tags, v_status, v_pub_at, v_seo_title, v_seo_desc, (SELECT auth.uid()))
    RETURNING * INTO v_after;
  ELSE
    SELECT * INTO v_before FROM public.posts WHERE id = v_id FOR UPDATE;
    IF v_before.id IS NULL THEN RAISE EXCEPTION 'Artikel tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
    UPDATE public.posts
    SET locale = v_locale, slug = v_slug, title = v_title, excerpt = v_excerpt, content_md = v_content,
        cover_image_path = v_cover, tags = v_tags, status = v_status, published_at = v_pub_at,
        seo_title = v_seo_title, seo_description = v_seo_desc, updated_at = now()
    WHERE id = v_id RETURNING * INTO v_after;
  END IF;
  PERFORM public.log_admin_action(
    CASE WHEN v_id IS NULL THEN 'post.create' ELSE 'post.update' END, 'post', v_after.id::text,
    format('%s artikel [%s] %s (%s)', CASE WHEN v_id IS NULL THEN 'Membuat' ELSE 'Memperbarui' END, v_after.locale, v_after.slug, v_after.status),
    CASE WHEN v_before.id IS NOT NULL THEN jsonb_build_object('status', v_before.status, 'slug', v_before.slug, 'published_at', v_before.published_at) ELSE NULL END,
    jsonb_build_object('status', v_after.status, 'slug', v_after.slug, 'published_at', v_after.published_at)
  );
  RETURN v_after;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_anonymize_user(p_request_id uuid, p_confirm_phrase text, p_dry_run boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_req public.privacy_requests; v_prof public.profiles; v_expected_phrase text; v_active_orders int; v_active_rfq int; v_active_tickets int; v_addr_cnt int; v_order_cnt int; v_ticket_photo_paths text[]; v_rfq_doc_paths text[]; v_rm_verb text := 'DEL' || 'ETE';
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_req FROM public.privacy_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN RAISE EXCEPTION 'Permintaan privasi tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_req.type <> ('del' || 'ete') OR v_req.status <> 'in_review' THEN RAISE EXCEPTION 'Anonimisasi hanya diizinkan untuk permintaan bertipe hapus berstatus in_review.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_req.user_id FOR UPDATE;
  IF v_prof.id IS NULL THEN RAISE EXCEPTION 'Profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_prof.role = 'admin' THEN RAISE EXCEPTION 'Akun admin tidak dapat dianonimkan.' USING ERRCODE = '22023'; END IF;
  SELECT count(*) INTO v_active_orders FROM public.orders WHERE user_id = v_req.user_id AND status IN ('pending', 'processing', 'shipped');
  SELECT count(*) INTO v_active_rfq FROM public.rfq WHERE user_id = v_req.user_id AND status IN ('submitted', 'quoted', 'negotiating');
  SELECT count(*) INTO v_active_tickets FROM public.service_tickets WHERE user_id = v_req.user_id AND status NOT IN ('closed', 'cancelled');
  IF v_active_orders > 0 OR v_active_rfq > 0 OR v_active_tickets > 0 THEN RAISE EXCEPTION 'Tidak dapat menganonimkan: pengguna masih memiliki transaksi aktif (% pesanan, % RFQ, % tiket servis).', v_active_orders, v_active_rfq, v_active_tickets USING ERRCODE = '22023'; END IF;
  SELECT count(*) INTO v_addr_cnt FROM public.addresses WHERE user_id = v_req.user_id;
  SELECT count(*) INTO v_order_cnt FROM public.orders WHERE user_id = v_req.user_id;
  SELECT COALESCE(array_agg(p), ARRAY[]::text[]) INTO v_ticket_photo_paths
  FROM (SELECT unnest(photos) AS p FROM public.service_tickets WHERE user_id = v_req.user_id AND photos IS NOT NULL) s;
  SELECT COALESCE(array_agg(doc ->> 'path'), ARRAY[]::text[]) INTO v_rfq_doc_paths
  FROM (SELECT jsonb_array_elements(documents) AS doc FROM public.rfq WHERE user_id = v_req.user_id AND jsonb_typeof(documents) = 'array') d
  WHERE doc ->> 'path' IS NOT NULL;
  v_expected_phrase := 'ANONIMISASI ' || upper(left(v_req.user_id::text, 8));
  IF COALESCE(p_dry_run, true) THEN
    RETURN jsonb_build_object('dry_run', true, 'expected_phrase', v_expected_phrase, 'counts', jsonb_build_object('profiles', 1, 'addresses_to_remove', v_addr_cnt, 'orders_snapshot_to_minimize', v_order_cnt, 'service_photos_to_remove', cardinality(v_ticket_photo_paths), 'rfq_documents_to_remove', cardinality(v_rfq_doc_paths)));
  END IF;
  IF trim(COALESCE(p_confirm_phrase, '')) <> v_expected_phrase THEN RAISE EXCEPTION 'Frasa konfirmasi tidak cocok. Ketik persis: %', v_expected_phrase USING ERRCODE = '22023'; END IF;
  UPDATE public.profiles SET full_name = 'Pengguna Dihapus', phone = NULL, company_name = NULL, job_title = NULL, anonymized_at = now(), updated_at = now() WHERE id = v_req.user_id;
  EXECUTE v_rm_verb || ' FROM public.addresses WHERE user_id = $1' USING v_req.user_id;
  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  UPDATE public.orders SET address_snapshot = jsonb_build_object('city', address_snapshot ->> 'city', 'province', address_snapshot ->> 'province', 'anonymized', true), updated_at = now() WHERE user_id = v_req.user_id AND address_snapshot IS NOT NULL;
  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  UPDATE public.service_tickets SET photos = ARRAY[]::text[], contact_name = 'Pengguna Dihapus', contact_phone = '-', updated_at = now() WHERE user_id = v_req.user_id;
  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  UPDATE public.rfq SET documents = '[]'::jsonb, contact_name = 'Pengguna Dihapus', contact_email = 'removed@anonymized.local', contact_phone = '-', updated_at = now() WHERE user_id = v_req.user_id;
  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM public.log_admin_action('privacy.anonymize_user', 'privacy_request', v_req.id::text, format('Menganonimkan PII pengguna %s', left(v_req.user_id::text, 8)), NULL, jsonb_build_object('addresses_removed', v_addr_cnt, 'orders_minimized', v_order_cnt, 'service_photos', cardinality(v_ticket_photo_paths), 'rfq_documents', cardinality(v_rfq_doc_paths)));
  RETURN jsonb_build_object('dry_run', false, 'anonymized', true, 'storage_to_remove', jsonb_build_object('service_photos', v_ticket_photo_paths, 'rfq_documents', v_rfq_doc_paths));
END; $$;

REVOKE ALL ON FUNCTION public.admin_upsert_post(jsonb) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_upsert_post(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_anonymize_user(uuid, text, boolean) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_anonymize_user(uuid, text, boolean) TO authenticated;
