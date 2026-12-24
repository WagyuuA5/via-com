-- =============================================================================
-- Migration 0042: Fitur Ulasan Pelanggan (Tahap 4 — Bagian 4, 5, 8.6, 8.7)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- - Tabel public.reviews dengan RLS ketat (tanpa ekspos email/user_id ke publik)
-- - 1 ulasan per transaksi (order / rfq / service_ticket), lencana Terverifikasi
-- - RPC pelanggan: submit_review, update_own_review, delete_own_review (batas laju)
-- - RPC publik: list_approved_reviews (tanpa PII)
-- - RPC admin: admin_moderate_review (approve/reject/hide/feature/reply; 4 alasan baku;
--   admin tidak boleh mengubah rating atau isi; wajib aal2 & tercatat di audit log)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  service_type text NOT NULL
    CHECK (service_type IN ('sewa', 'pembelian', 'servis', 'garansi', 'pengantaran')),
  product_id uuid NULL REFERENCES public.products(id) ON DELETE SET NULL,
  order_id uuid NULL REFERENCES public.orders(id) ON DELETE SET NULL,
  rfq_id uuid NULL REFERENCES public.rfq(id) ON DELETE SET NULL,
  ticket_id uuid NULL REFERENCES public.service_tickets(id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 20 AND 600),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 80),
  author_role text NULL CHECK (author_role IS NULL OR char_length(btrim(author_role)) <= 80),
  company text NULL CHECK (company IS NULL OR char_length(btrim(company)) <= 120),
  consent_confirmed boolean NOT NULL DEFAULT false CHECK (consent_confirmed = true),
  is_verified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  rejection_reason text NULL
    CHECK (
      rejection_reason IS NULL
      OR rejection_reason IN ('spam', 'kata_kasar', 'data_pribadi', 'tidak_relevan')
    ),
  admin_reply text NULL CHECK (admin_reply IS NULL OR char_length(btrim(admin_reply)) <= 600),
  admin_replied_at timestamptz NULL,
  is_featured boolean NOT NULL DEFAULT false,
  is_demo boolean NOT NULL DEFAULT false,
  moderated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Satu ulasan per transaksi
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_user_order
  ON public.reviews (user_id, order_id) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_user_rfq
  ON public.reviews (user_id, rfq_id) WHERE rfq_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_user_ticket
  ON public.reviews (user_id, ticket_id) WHERE ticket_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reviews_status_featured
  ON public.reviews (status, is_featured, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_product_approved
  ON public.reviews (product_id, created_at DESC) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_reviews_user_created
  ON public.reviews (user_id, created_at DESC);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- RLS: hanya pemilik membaca miliknya sendiri dan admin membaca semua.
-- Publik membaca HANYA lewat RPC list_approved_reviews (tanpa user_id/email).
DROP POLICY IF EXISTS reviews_owner_select ON public.reviews;
CREATE POLICY reviews_owner_select ON public.reviews
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS reviews_admin_select ON public.reviews;
CREATE POLICY reviews_admin_select ON public.reviews
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Tidak ada INSERT/UPDATE/DELETE langsung dari klien: semua mutasi wajib melalui RPC
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reviews FROM anon, authenticated;

-- 1. RPC Publik: list_approved_reviews (tanpa user_id atau email)
CREATE OR REPLACE FUNCTION public.list_approved_reviews(
  p_featured_only boolean DEFAULT false,
  p_product_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  service_type text,
  product_id uuid,
  rating smallint,
  content text,
  display_name text,
  author_role text,
  company text,
  is_verified boolean,
  admin_reply text,
  admin_replied_at timestamptz,
  is_featured boolean,
  is_demo boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    r.id,
    r.service_type,
    r.product_id,
    r.rating,
    r.content,
    r.display_name,
    r.author_role,
    r.company,
    r.is_verified,
    r.admin_reply,
    r.admin_replied_at,
    r.is_featured,
    r.is_demo,
    r.created_at
  FROM public.reviews r
  WHERE r.status = 'approved'
    AND (NOT COALESCE(p_featured_only, false) OR r.is_featured = true)
    AND (p_product_id IS NULL OR r.product_id = p_product_id)
  ORDER BY r.is_featured DESC, r.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.list_approved_reviews(boolean, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_approved_reviews(boolean, uuid, integer) TO anon, authenticated;

-- 2. RPC Pelanggan: submit_review (wajib login, batas laju 5/jam, lencana Terverifikasi otomatis)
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

  -- Batas laju: maksimal 5 ulasan per jam per pengguna
  SELECT count(*)::int INTO v_recent_count
  FROM public.reviews
  WHERE user_id = v_uid
    AND created_at > now() - interval '1 hour';

  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Terlalu banyak pengiriman ulasan dalam 1 jam terakhir. Silakan coba lagi nanti.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Verifikasi transaksi selesai milik pengguna
  IF p_order_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = p_order_id AND user_id = v_uid AND status = 'completed'::public.order_status
    ) THEN
      v_verified := true;
    END IF;
  END IF;

  IF p_rfq_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.rfq
      WHERE id = p_rfq_id AND user_id = v_uid AND status IN ('approved'::public.rfq_status, 'completed'::public.rfq_status)
    ) THEN
      v_verified := true;
    END IF;
  END IF;

  IF p_ticket_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.service_tickets
      WHERE id = p_ticket_id AND user_id = v_uid AND status IN ('completed'::public.ticket_status, 'closed'::public.ticket_status)
    ) THEN
      v_verified := true;
    END IF;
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

REVOKE ALL ON FUNCTION public.submit_review(text, integer, text, text, text, text, boolean, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_review(text, integer, text, text, text, text, boolean, uuid, uuid, uuid, uuid) TO authenticated;

-- 3. RPC Pelanggan: update_own_review (hasil edit kembali berstatus pending untuk ditinjau ulang)
CREATE OR REPLACE FUNCTION public.update_own_review(
  p_review_id uuid,
  p_rating integer,
  p_content text,
  p_display_name text,
  p_author_role text DEFAULT NULL,
  p_company text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_clean_content text := btrim(COALESCE(p_content, ''));
  v_clean_name text := btrim(COALESCE(p_display_name, ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.' USING ERRCODE = '42501';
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

  UPDATE public.reviews
  SET rating = p_rating::smallint,
      content = v_clean_content,
      display_name = v_clean_name,
      author_role = NULLIF(btrim(COALESCE(p_author_role, '')), ''),
      company = NULLIF(btrim(COALESCE(p_company, '')), ''),
      status = 'pending',
      is_featured = false,
      rejection_reason = NULL,
      updated_at = now()
  WHERE id = p_review_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ulasan tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.update_own_review(uuid, integer, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_own_review(uuid, integer, text, text, text, text) TO authenticated;

-- 4. RPC Pelanggan: delete_own_review
CREATE OR REPLACE FUNCTION public.delete_own_review(p_review_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.reviews
  WHERE id = p_review_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ulasan tidak ditemukan atau bukan milik Anda.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_review(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_own_review(uuid) TO authenticated;

-- 5. RPC Admin: admin_moderate_review (approve | reject | hide | feature | reply)
-- Admin TIDAK BOLEH mengubah rating atau isi ulasan.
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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin yang dapat memoderasi ulasan.' USING ERRCODE = '42501';
  END IF;

  PERFORM public.require_admin_aal2();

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
      RAISE EXCEPTION 'Alasan tolak wajib salah satu dari: spam, kata_kasar, data_pribadi, tidak_relevan.'
        USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION public.admin_moderate_review(uuid, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_moderate_review(uuid, text, text, text, boolean) TO authenticated;
