-- =============================================================================
-- Migration 0043: Perbaikan enum & penjaga admin pada RPC ulasan (signature sama)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.submit_review(
  p_service_type text,
  p_rating integer,
  p_content text,
  p_display_name text,
  p_author_role text DEFAULT NULL,
  p_company text DEFAULT NULL,
  p_consent boolean DEFAULT false,
  p_product_id uuid DEFAULT NULL,
  p_order_id uuid DEFAULT NULL,
  p_rfq_id uuid DEFAULT NULL,
  p_ticket_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_recent_count integer := 0;
  v_verified boolean := false;
  v_review_id uuid;
  v_clean_content text := btrim(COALESCE(p_content, ''));
  v_clean_name text := btrim(COALESCE(p_display_name, ''));
  v_clean_role text := NULLIF(btrim(COALESCE(p_author_role, '')), '');
  v_clean_company text := NULLIF(btrim(COALESCE(p_company, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu untuk menulis ulasan.' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(p_consent, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Persetujuan publikasi wajib dicentang.' USING ERRCODE = '22023';
  END IF;
  IF p_service_type NOT IN ('sewa', 'pembelian', 'servis', 'garansi', 'pengantaran') THEN
    RAISE EXCEPTION 'Jenis layanan tidak valid.' USING ERRCODE = '22023';
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating harus antara 1 sampai 5.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_clean_content) < 20 OR char_length(v_clean_content) > 600 THEN
    RAISE EXCEPTION 'Isi ulasan harus antara 20 sampai 600 karakter.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Nama tampil harus antara 2 sampai 80 karakter.' USING ERRCODE = '22023';
  END IF;

  SELECT count(*)::int INTO v_recent_count
  FROM public.reviews
  WHERE user_id = v_uid AND created_at > now() - interval '1 hour';
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Terlalu banyak pengiriman ulasan dalam 1 jam terakhir. Silakan coba lagi nanti.' USING ERRCODE = 'P0001';
  END IF;

  IF p_order_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.orders WHERE id = p_order_id AND user_id = v_uid AND status = 'delivered'::public.order_status
  ) THEN
    v_verified := true;
  END IF;
  IF p_rfq_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.rfq WHERE id = p_rfq_id AND user_id = v_uid AND status = 'accepted'::public.rfq_status
  ) THEN
    v_verified := true;
  END IF;
  IF p_ticket_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.service_tickets WHERE id = p_ticket_id AND user_id = v_uid AND status IN ('done'::public.ticket_status, 'closed'::public.ticket_status)
  ) THEN
    v_verified := true;
  END IF;

  INSERT INTO public.reviews (
    user_id, service_type, product_id, order_id, rfq_id, ticket_id,
    rating, content, display_name, author_role, company,
    consent_confirmed, is_verified, status
  ) VALUES (
    v_uid, p_service_type, p_product_id, p_order_id, p_rfq_id, p_ticket_id,
    p_rating::smallint, v_clean_content, v_clean_name, v_clean_role, v_clean_company,
    true, v_verified, 'pending'
  )
  RETURNING id INTO v_review_id;

  RETURN v_review_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_moderate_review(
  p_review_id uuid,
  p_action text,
  p_rejection_reason text DEFAULT NULL,
  p_admin_reply text DEFAULT NULL,
  p_is_featured boolean DEFAULT NULL
)
RETURNS public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.reviews;
  v_reply text := NULLIF(btrim(COALESCE(p_admin_reply, '')), '');
  v_mfa_req boolean := false;
  v_aal text := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', 'aal1');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin yang dapat memoderasi ulasan.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE((value)::boolean, false) INTO v_mfa_req
  FROM public.app_settings WHERE key = 'admin_mfa_required';
  IF v_mfa_req AND v_aal <> 'aal2' THEN
    RAISE EXCEPTION 'Aksi admin memerlukan verifikasi MFA (aal2).' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.reviews WHERE id = p_review_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ulasan tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF p_action = 'approve' THEN
    UPDATE public.reviews
    SET status = 'approved',
        rejection_reason = NULL,
        moderated_by = (SELECT auth.uid()),
        moderated_at = now(),
        updated_at = now()
    WHERE id = p_review_id
    RETURNING * INTO v_row;
  ELSIF p_action = 'reject' THEN
    IF p_rejection_reason IS NULL OR p_rejection_reason NOT IN ('spam', 'kata_kasar', 'data_pribadi', 'tidak_relevan') THEN
      RAISE EXCEPTION 'Alasan tolak wajib salah satu dari: spam, kata_kasar, data_pribadi, tidak_relevan.' USING ERRCODE = '22023';
    END IF;
    UPDATE public.reviews
    SET status = 'rejected',
        is_featured = false,
        rejection_reason = p_rejection_reason,
        moderated_by = (SELECT auth.uid()),
        moderated_at = now(),
        updated_at = now()
    WHERE id = p_review_id
    RETURNING * INTO v_row;
  ELSIF p_action = 'hide' THEN
    UPDATE public.reviews
    SET status = 'hidden',
        is_featured = false,
        moderated_by = (SELECT auth.uid()),
        moderated_at = now(),
        updated_at = now()
    WHERE id = p_review_id
    RETURNING * INTO v_row;
  ELSIF p_action = 'feature' THEN
    IF v_row.status <> 'approved' AND COALESCE(p_is_featured, false) = true THEN
      RAISE EXCEPTION 'Hanya ulasan yang disetujui yang dapat disorot ke beranda.' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.reviews
    SET is_featured = COALESCE(p_is_featured, NOT v_row.is_featured),
        moderated_by = (SELECT auth.uid()),
        moderated_at = now(),
        updated_at = now()
    WHERE id = p_review_id
    RETURNING * INTO v_row;
  ELSIF p_action = 'reply' THEN
    IF v_reply IS NULL OR char_length(v_reply) > 600 THEN
      RAISE EXCEPTION 'Balasan admin wajib diisi (maksimal 600 karakter).' USING ERRCODE = '22023';
    END IF;
    UPDATE public.reviews
    SET admin_reply = v_reply,
        admin_replied_at = now(),
        moderated_by = (SELECT auth.uid()),
        moderated_at = now(),
        updated_at = now()
    WHERE id = p_review_id
    RETURNING * INTO v_row;
  ELSE
    RAISE EXCEPTION 'Aksi moderasi tidak dikenal: %', p_action USING ERRCODE = '22023';
  END IF;

  PERFORM public.log_admin_action(
    'review.' || p_action,
    'review',
    p_review_id::text,
    format('Moderasi ulasan (%s): status=%s, featured=%s', p_action, v_row.status, v_row.is_featured),
    NULL,
    jsonb_build_object(
      'action', p_action,
      'status', v_row.status,
      'is_featured', v_row.is_featured,
      'rejection_reason', v_row.rejection_reason
    )
  );

  RETURN v_row;
END;
$$;
