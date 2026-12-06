-- =============================================================================
-- Migration 0025: Phase 9C RPCs — Blog CMS (Upsert), Pengguna & Peran, Laporan
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_upsert_post(p jsonb) RETURNS public.posts LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_locale text; v_slug text; v_title text; v_excerpt text; v_content text; v_cover text; v_tags text[]; v_status text; v_pub_at timestamptz; v_seo_title text; v_seo_desc text; v_before public.posts; v_after public.posts;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  v_id := NULLIF(p ->> 'id', '')::uuid; v_locale := COALESCE(NULLIF(trim(p ->> 'locale'), ''), 'id');
  v_slug := regexp_replace(lower(regexp_replace(trim(COALESCE(p ->> 'slug', '')), '[^a-z0-9-]+', '-', 'g')), '(^-+|-+$)', '', 'g');
  v_title := trim(COALESCE(p ->> 'title', '')); v_excerpt := trim(COALESCE(p ->> 'excerpt', '')); v_content := COALESCE(p ->> 'content_md', '');
  v_cover := NULLIF(trim(COALESCE(p ->> 'cover_image', '')), ''); v_status := COALESCE(NULLIF(trim(p ->> 'status'), ''), 'draft');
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
    INSERT INTO public.posts (locale, slug, title, excerpt, content_md, cover_image, tags, status, published_at, seo_title, seo_description, author_id) VALUES (v_locale, v_slug, v_title, v_excerpt, v_content, v_cover, v_tags, v_status, v_pub_at, v_seo_title, v_seo_desc, (SELECT auth.uid())) RETURNING * INTO v_after;
  ELSE
    SELECT * INTO v_before FROM public.posts WHERE id = v_id FOR UPDATE;
    IF v_before.id IS NULL THEN RAISE EXCEPTION 'Artikel tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
    UPDATE public.posts SET locale = v_locale, slug = v_slug, title = v_title, excerpt = v_excerpt, content_md = v_content, cover_image = v_cover, tags = v_tags, status = v_status, published_at = v_pub_at, seo_title = v_seo_title, seo_description = v_seo_desc, updated_at = now() WHERE id = v_id RETURNING * INTO v_after;
  END IF;
  PERFORM public.log_admin_action(CASE WHEN v_id IS NULL THEN 'post.create' ELSE 'post.update' END, 'post', v_after.id::text, format('%s artikel [%s] %s (%s)', CASE WHEN v_id IS NULL THEN 'Membuat' ELSE 'Memperbarui' END, v_after.locale, v_after.slug, v_after.status), CASE WHEN v_before.id IS NOT NULL THEN jsonb_build_object('status', v_before.status, 'slug', v_before.slug, 'published_at', v_before.published_at) ELSE NULL END, jsonb_build_object('status', v_after.status, 'slug', v_after.slug, 'published_at', v_after.published_at));
  RETURN v_after;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_list_users(p_search text DEFAULT NULL, p_role text DEFAULT NULL, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE (id uuid, email text, full_name text, phone text, company_name text, job_title text, role public.user_role, email_confirmed_at timestamptz, last_sign_in_at timestamptz, has_verified_mfa boolean, anonymized_at timestamptz, created_at timestamptz, total_count bigint) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_q text := NULLIF(trim(COALESCE(p_search, '')), ''); v_lim integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100); v_off integer := GREATEST(COALESCE(p_offset, 0), 0);
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  RETURN QUERY WITH base AS (
    SELECT pr.id, u.email::text AS email, pr.full_name, pr.phone, pr.company_name, pr.job_title, pr.role, u.email_confirmed_at, u.last_sign_in_at, EXISTS (SELECT 1 FROM auth.mfa_factors mf WHERE mf.user_id = pr.id AND mf.status = 'verified') AS has_verified_mfa, pr.anonymized_at, pr.created_at
    FROM public.profiles pr JOIN auth.users u ON u.id = pr.id
    WHERE (p_role IS NULL OR p_role = '' OR pr.role::text = p_role) AND (v_q IS NULL OR pr.full_name ILIKE '%' || v_q || '%' OR COALESCE(pr.company_name, '') ILIKE '%' || v_q || '%' OR COALESCE(u.email::text, '') ILIKE '%' || v_q || '%')
  ) SELECT b.*, count(*) OVER() AS total_count FROM base b ORDER BY b.created_at DESC LIMIT v_lim OFFSET v_off;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_user_id uuid, p_role public.user_role, p_reason text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_actor uuid; v_aal text; v_before public.profiles; v_after public.profiles; v_admin_count int; v_email_confirmed timestamptz; v_has_mfa boolean;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  v_actor := (SELECT auth.uid()); v_aal := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', 'aal1');
  IF v_aal <> 'aal2' THEN RAISE EXCEPTION 'Perubahan peran selalu mewajibkan sesi MFA terverifikasi (aal2).' USING ERRCODE = '42501'; END IF;
  IF p_user_id = v_actor THEN RAISE EXCEPTION 'Admin tidak dapat mengubah perannya sendiri.' USING ERRCODE = '22023'; END IF;
  IF char_length(trim(COALESCE(p_reason, ''))) < 5 THEN RAISE EXCEPTION 'Alasan perubahan peran wajib diisi (minimal 5 karakter).' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_before FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF v_before.id IS NULL THEN RAISE EXCEPTION 'Pengguna tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_before.role = p_role THEN RETURN v_before; END IF;
  IF v_before.role = 'admin' AND p_role = 'user' THEN
    SELECT count(*) INTO v_admin_count FROM public.profiles WHERE role = 'admin';
    IF v_admin_count <= 1 THEN RAISE EXCEPTION 'Tidak dapat menurunkan admin terakhir.' USING ERRCODE = '22023'; END IF;
  END IF;
  IF p_role = 'admin' THEN
    SELECT u.email_confirmed_at INTO v_email_confirmed FROM auth.users u WHERE u.id = p_user_id;
    IF v_email_confirmed IS NULL THEN RAISE EXCEPTION 'Promosi ke admin ditolak: email pengguna belum terverifikasi.' USING ERRCODE = '22023'; END IF;
    SELECT EXISTS (SELECT 1 FROM auth.mfa_factors mf WHERE mf.user_id = p_user_id AND mf.status = 'verified') INTO v_has_mfa;
    IF NOT v_has_mfa THEN RAISE EXCEPTION 'Promosi ke admin ditolak: pengguna belum memiliki faktor MFA TOTP terverifikasi.' USING ERRCODE = '22023'; END IF;
  END IF;
  UPDATE public.profiles SET role = p_role, updated_at = now() WHERE id = p_user_id RETURNING * INTO v_after;
  PERFORM public.log_admin_action('user.role_change', 'profile', p_user_id::text, format('Peran pengguna diubah: %s -> %s', v_before.role, p_role), jsonb_build_object('role', v_before.role), jsonb_build_object('role', v_after.role, 'reason', trim(p_reason)));
  RETURN v_after;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_report_overview(p_from date, p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_start timestamptz; v_end timestamptz; v_revenue numeric; v_paid_orders bigint; v_avg_order numeric; v_rfq_submitted bigint; v_rfq_accepted bigint; v_rfq_quoted_value numeric; v_tickets_total bigint; v_warranty_claims bigint; v_avg_service_hours numeric;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR (p_to - p_from) > 366 THEN RAISE EXCEPTION 'Rentang tanggal tidak valid (maksimal 366 hari).' USING ERRCODE = '22023'; END IF;
  v_start := (p_from::timestamp AT TIME ZONE 'Asia/Jakarta'); v_end := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Jakarta');
  SELECT COALESCE(SUM(COALESCE(paid_amount, total)), 0), COUNT(*), COALESCE(ROUND(AVG(COALESCE(paid_amount, total)), 2), 0) INTO v_revenue, v_paid_orders, v_avg_order FROM public.orders WHERE created_at >= v_start AND created_at < v_end AND payment_status = 'paid' AND status <> 'cancelled';
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'accepted'), COALESCE(SUM(quoted_total) FILTER (WHERE quoted_total IS NOT NULL), 0) INTO v_rfq_submitted, v_rfq_accepted, v_rfq_quoted_value FROM public.rfq WHERE created_at >= v_start AND created_at < v_end;
  SELECT COUNT(*), COUNT(*) FILTER (WHERE ticket_type = 'warranty_claim') INTO v_tickets_total, v_warranty_claims FROM public.service_tickets WHERE created_at >= v_start AND created_at < v_end;
  SELECT COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (done_at - st.created_at)) / 3600.0)::numeric, 2), 0) INTO v_avg_service_hours FROM public.service_tickets st JOIN LATERAL (SELECT MIN(te.created_at) AS done_at FROM public.ticket_events te WHERE te.ticket_id = st.id AND te.status = 'done') d ON d.done_at IS NOT NULL WHERE st.created_at >= v_start AND st.created_at < v_end;
  RETURN jsonb_build_object('from', p_from, 'to', p_to, 'revenue', v_revenue, 'paid_orders', v_paid_orders, 'avg_order_value', v_avg_order, 'rfq_submitted', v_rfq_submitted, 'rfq_accepted', v_rfq_accepted, 'rfq_conversion_pct', CASE WHEN v_rfq_submitted > 0 THEN ROUND((v_rfq_accepted::numeric / v_rfq_submitted) * 100, 1) ELSE 0 END, 'rfq_quoted_value', v_rfq_quoted_value, 'service_tickets', v_tickets_total, 'warranty_claims', v_warranty_claims, 'avg_service_hours', v_avg_service_hours);
END; $$;

CREATE OR REPLACE FUNCTION public.admin_report_timeseries(p_metric text, p_from date, p_to date, p_bucket text DEFAULT 'day') RETURNS TABLE (bucket_date date, value numeric) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_start timestamptz; v_end timestamptz;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR (p_to - p_from) > 366 THEN RAISE EXCEPTION 'Rentang tanggal tidak valid (maksimal 366 hari).' USING ERRCODE = '22023'; END IF;
  IF p_bucket NOT IN ('day', 'week', 'month') THEN RAISE EXCEPTION 'Bucket tidak valid: %', p_bucket USING ERRCODE = '22023'; END IF;
  IF p_metric NOT IN ('revenue', 'orders', 'rfq', 'tickets') THEN RAISE EXCEPTION 'Metrik tidak valid: %', p_metric USING ERRCODE = '22023'; END IF;
  v_start := (p_from::timestamp AT TIME ZONE 'Asia/Jakarta'); v_end := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Jakarta');
  IF p_metric = 'revenue' THEN RETURN QUERY SELECT date_trunc(p_bucket, (o.created_at AT TIME ZONE 'Asia/Jakarta'))::date, COALESCE(SUM(COALESCE(o.paid_amount, o.total)), 0)::numeric FROM public.orders o WHERE o.created_at >= v_start AND o.created_at < v_end AND o.payment_status = 'paid' AND o.status <> 'cancelled' GROUP BY 1 ORDER BY 1 ASC;
  ELSIF p_metric = 'orders' THEN RETURN QUERY SELECT date_trunc(p_bucket, (o.created_at AT TIME ZONE 'Asia/Jakarta'))::date, COUNT(*)::numeric FROM public.orders o WHERE o.created_at >= v_start AND o.created_at < v_end AND o.payment_status = 'paid' AND o.status <> 'cancelled' GROUP BY 1 ORDER BY 1 ASC;
  ELSIF p_metric = 'rfq' THEN RETURN QUERY SELECT date_trunc(p_bucket, (r.created_at AT TIME ZONE 'Asia/Jakarta'))::date, COUNT(*)::numeric FROM public.rfq r WHERE r.created_at >= v_start AND r.created_at < v_end GROUP BY 1 ORDER BY 1 ASC;
  ELSE RETURN QUERY SELECT date_trunc(p_bucket, (st.created_at AT TIME ZONE 'Asia/Jakarta'))::date, COUNT(*)::numeric FROM public.service_tickets st WHERE st.created_at >= v_start AND st.created_at < v_end GROUP BY 1 ORDER BY 1 ASC;
  END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_report_top_products(p_from date, p_to date, p_limit integer DEFAULT 10) RETURNS TABLE (product_id uuid, name text, units_sold bigint, revenue numeric) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_start timestamptz; v_end timestamptz; v_lim integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 50);
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR (p_to - p_from) > 366 THEN RAISE EXCEPTION 'Rentang tanggal tidak valid (maksimal 366 hari).' USING ERRCODE = '22023'; END IF;
  v_start := (p_from::timestamp AT TIME ZONE 'Asia/Jakarta'); v_end := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Jakarta');
  RETURN QUERY SELECT oi.product_id, MAX(oi.name_snapshot), SUM(oi.qty)::bigint, SUM(oi.price_snapshot * oi.qty)::numeric FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id WHERE o.created_at >= v_start AND o.created_at < v_end AND o.payment_status = 'paid' AND o.status <> 'cancelled' GROUP BY oi.product_id ORDER BY 4 DESC, 3 DESC LIMIT v_lim;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_report_service(p_from date, p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_start timestamptz; v_end timestamptz; v_by_status jsonb; v_by_category jsonb; v_avg_hours numeric; v_median_hours numeric;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR (p_to - p_from) > 366 THEN RAISE EXCEPTION 'Rentang tanggal tidak valid (maksimal 366 hari).' USING ERRCODE = '22023'; END IF;
  v_start := (p_from::timestamp AT TIME ZONE 'Asia/Jakarta'); v_end := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Jakarta');
  SELECT COALESCE(jsonb_object_agg(status::text, cnt), '{}'::jsonb) INTO v_by_status FROM (SELECT status, COUNT(*) AS cnt FROM public.service_tickets WHERE created_at >= v_start AND created_at < v_end GROUP BY status) s;
  SELECT COALESCE(jsonb_object_agg(category::text, cnt), '{}'::jsonb) INTO v_by_category FROM (SELECT category, COUNT(*) AS cnt FROM public.service_tickets WHERE created_at >= v_start AND created_at < v_end GROUP BY category) c;
  SELECT COALESCE(ROUND(AVG(hrs)::numeric, 2), 0), COALESCE(ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hrs)::numeric, 2), 0) INTO v_avg_hours, v_median_hours FROM (SELECT EXTRACT(EPOCH FROM (d.done_at - st.created_at)) / 3600.0 AS hrs FROM public.service_tickets st JOIN LATERAL (SELECT MIN(te.created_at) AS done_at FROM public.ticket_events te WHERE te.ticket_id = st.id AND te.status = 'done') d ON d.done_at IS NOT NULL WHERE st.created_at >= v_start AND st.created_at < v_end) t;
  RETURN jsonb_build_object('by_status', v_by_status, 'by_category', v_by_category, 'avg_resolution_hours', v_avg_hours, 'median_resolution_hours', v_median_hours);
END; $$;

REVOKE ALL ON FUNCTION public.admin_upsert_post(jsonb) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_upsert_post(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_list_users(text, text, integer, integer) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_list_users(text, text, integer, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_user_role(uuid, public.user_role, text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.user_role, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_report_overview(date, date) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_report_overview(date, date) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_report_timeseries(text, date, date, text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_report_timeseries(text, date, date, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_report_top_products(date, date, integer) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_report_top_products(date, date, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_report_service(date, date) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_report_service(date, date) TO authenticated;
