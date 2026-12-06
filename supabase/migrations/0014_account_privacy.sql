-- =============================================================================
-- Migration 0014: Account Profile Bounds & Privacy Requests (UU PDP / GDPR)
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Tambah kolom jabatan & constraint panjang teks pada public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS job_title text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_full_name_len_chk') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_full_name_len_chk
      CHECK (full_name IS NULL OR char_length(trim(full_name)) <= 120);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_phone_len_chk') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_phone_len_chk
      CHECK (phone IS NULL OR char_length(trim(phone)) <= 30);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_company_name_len_chk') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_company_name_len_chk
      CHECK (company_name IS NULL OR char_length(trim(company_name)) <= 150);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_job_title_len_chk') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_job_title_len_chk
      CHECK (job_title IS NULL OR char_length(trim(job_title)) <= 100);
  END IF;
END
$$;

-- 2. Tabel public.privacy_requests (ekspor & penghapusan data pribadi)
CREATE TABLE IF NOT EXISTS public.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('export', 'delete')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'done', 'rejected')),
  note text CHECK (note IS NULL OR char_length(trim(note)) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz,
  handled_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL
);

COMMENT ON TABLE public.privacy_requests IS 'Permintaan ekspor atau penghapusan data pribadi pengguna (ditangani admin).';

CREATE INDEX IF NOT EXISTS idx_privacy_requests_user_created
  ON public.privacy_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_handled_by
  ON public.privacy_requests (handled_by);

ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'privacy_requests' AND policyname = 'privacy_requests_select_own_or_admin') THEN
    CREATE POLICY privacy_requests_select_own_or_admin ON public.privacy_requests
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'privacy_requests' AND policyname = 'privacy_requests_insert_admin_only') THEN
    CREATE POLICY privacy_requests_insert_admin_only ON public.privacy_requests
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'privacy_requests' AND policyname = 'privacy_requests_update_admin_only') THEN
    CREATE POLICY privacy_requests_update_admin_only ON public.privacy_requests
      FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'privacy_requests' AND policyname = 'privacy_requests_delete_admin_only') THEN
    CREATE POLICY privacy_requests_delete_admin_only ON public.privacy_requests
      FOR DELETE TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- 3. RPC create_privacy_request(p_type, p_note)
CREATE OR REPLACE FUNCTION public.create_privacy_request(
  p_type text,
  p_note text DEFAULT NULL
)
RETURNS public.privacy_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_recent_count integer;
  v_open_same_type integer;
  v_clean_note text;
  v_req public.privacy_requests;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan masuk terlebih dahulu' USING ERRCODE = '42501';
  END IF;

  IF p_type IS NULL OR p_type NOT IN ('export', 'delete') THEN
    RAISE EXCEPTION 'Jenis permintaan privasi harus export atau delete.' USING ERRCODE = 'P0001';
  END IF;

  v_clean_note := NULLIF(trim(COALESCE(p_note, '')), '');
  IF v_clean_note IS NOT NULL AND char_length(v_clean_note) > 1000 THEN
    RAISE EXCEPTION 'Catatan permintaan maksimal 1000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.privacy_requests
  WHERE user_id = v_uid
    AND created_at >= (now() - interval '24 hours');

  IF v_recent_count >= 3 THEN
    RAISE EXCEPTION 'Batas permintaan tercapai: maksimal 3 permintaan privasi dalam 24 jam.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_open_same_type
  FROM public.privacy_requests
  WHERE user_id = v_uid
    AND type = p_type
    AND status IN ('open', 'in_review');

  IF v_open_same_type > 0 THEN
    RAISE EXCEPTION 'Anda masih memiliki permintaan % yang sedang diproses.', p_type
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.privacy_requests (user_id, type, status, note)
  VALUES (v_uid, p_type, 'open', v_clean_note)
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.create_privacy_request(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_privacy_request(text, text) TO authenticated;
