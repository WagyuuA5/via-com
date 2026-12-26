-- =============================================================================
-- Migration 0015: Contact Messages & Public Rate-Limited Submission RPC
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(trim(email)) BETWEEN 5 AND 160),
  phone text CHECK (phone IS NULL OR char_length(trim(phone)) <= 30),
  company text CHECK (company IS NULL OR char_length(trim(company)) <= 150),
  subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 3 AND 160),
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 2000),
  locale text NOT NULL DEFAULT 'id' CHECK (locale IN ('id', 'en')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'archived')),
  client_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.contact_messages IS 'Pesan dari formulir /kontak publik. Tanpa akses klien langsung; hanya admin yang dapat membaca/mengelola.';

CREATE INDEX IF NOT EXISTS idx_contact_messages_hash_created
  ON public.contact_messages (client_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created
  ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contact_messages' AND policyname = 'contact_messages_admin_all') THEN
    CREATE POLICY contact_messages_admin_all ON public.contact_messages
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.submit_contact_message(
  p_name text,
  p_email text,
  p_phone text DEFAULT NULL,
  p_company text DEFAULT NULL,
  p_subject text DEFAULT '',
  p_message text DEFAULT '',
  p_locale text DEFAULT 'id',
  p_client_hash text DEFAULT 'unknown'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hash text;
  v_hash_count integer;
  v_global_count integer;
  v_clean_locale text;
BEGIN
  v_hash := left(COALESCE(NULLIF(trim(p_client_hash), ''), 'anon_default'), 128);

  -- Batas laju: maks 5 pesan per hash per jam dan 100 global per jam
  SELECT count(*) INTO v_hash_count
  FROM public.contact_messages
  WHERE client_hash = v_hash
    AND created_at >= (now() - interval '1 hour');

  SELECT count(*) INTO v_global_count
  FROM public.contact_messages
  WHERE created_at >= (now() - interval '1 hour');

  IF v_hash_count >= 5 OR v_global_count >= 100 THEN
    RETURN jsonb_build_object('accepted', false, 'rate_limited', true);
  END IF;

  IF p_name IS NULL OR char_length(trim(p_name)) < 2 OR char_length(trim(p_name)) > 120 THEN
    RAISE EXCEPTION 'Nama wajib diisi (2–120 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_email IS NULL OR trim(p_email) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR char_length(trim(p_email)) > 160 THEN
    RAISE EXCEPTION 'Alamat email tidak valid.' USING ERRCODE = 'P0001';
  END IF;

  IF p_subject IS NULL OR char_length(trim(p_subject)) < 3 OR char_length(trim(p_subject)) > 160 THEN
    RAISE EXCEPTION 'Subjek pesan wajib diisi (3–160 karakter).' USING ERRCODE = 'P0001';
  END IF;

  IF p_message IS NULL OR char_length(trim(p_message)) < 10 OR char_length(trim(p_message)) > 2000 THEN
    RAISE EXCEPTION 'Isi pesan wajib antara 10 hingga 2000 karakter.' USING ERRCODE = 'P0001';
  END IF;

  v_clean_locale := CASE WHEN p_locale = 'en' THEN 'en' ELSE 'id' END;

  INSERT INTO public.contact_messages (
    name,
    email,
    phone,
    company,
    subject,
    message,
    locale,
    status,
    client_hash
  )
  VALUES (
    trim(p_name),
    lower(trim(p_email)),
    NULLIF(trim(COALESCE(p_phone, '')), ''),
    NULLIF(trim(COALESCE(p_company, '')), ''),
    trim(p_subject),
    trim(p_message),
    v_clean_locale,
    'new',
    v_hash
  );

  RETURN jsonb_build_object('accepted', true, 'rate_limited', false);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_contact_message(text, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_contact_message(text, text, text, text, text, text, text, text) TO anon, authenticated;
