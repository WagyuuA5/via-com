-- =============================================================================
-- Migration 0050: Undangan Daftar Admin Sederhana & Kode Cadangan MFA (Fase 22)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- Keamanan:
-- 1. Token undangan acak 256-bit HANYA disimpan sebagai hash SHA-256 (64 hex),
--    sekali pakai (used_at), berlaku 24 jam (expires_at), terikat ke 1 email,
--    dan dapat dibatalkan (revoked_at).
-- 2. Pembuatan & pembatalan undangan dari aplikasi WAJIB admin ber-MFA (aal2).
-- 3. Bootstrap undangan admin pertama disediakan lewat fungsi khusus SQL Editor
--    (di-REVOKE dari PUBLIC, anon, authenticated; ditolak bila sudah ada admin).
-- 4. Klaim peran admin HANYA terjadi di server setelah token cocok DAN email
--    pengguna di auth.users telah terverifikasi (email_confirmed_at IS NOT NULL).
-- 5. Batas laju berbasis hash klien/pengguna dan pencatatan ke admin_audit_logs.
-- 6. Kode cadangan MFA sekali pakai disimpan sebagai hash SHA-256 per admin.
-- =============================================================================

-- 0. Izinkan pengguna ber-role 'admin' pada sesi AAL1 membaca flag admin_mfa_required
--    agar guard aplikasi selalu dapat mengalihkan sesi AAL1 ke halaman verifikasi MFA.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'app_settings'
      AND policyname = 'app_settings_select_mfa_flag_for_admin_role'
  ) THEN
    CREATE POLICY app_settings_select_mfa_flag_for_admin_role ON public.app_settings
      FOR SELECT TO authenticated
      USING (
        key = 'admin_mfa_required'
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = (SELECT auth.uid())
            AND p.role = 'admin'::public.user_role
        )
      );
  END IF;
END
$$;

-- 1. Tabel undangan admin (token mentah TIDAK PERNAH disimpan)
CREATE TABLE IF NOT EXISTS public.admin_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (
    char_length(trim(email)) BETWEEN 3 AND 160
    AND trim(email) ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  used_at timestamptz,
  claimed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_admin_invitations_expiry CHECK (expires_at > created_at)
);

COMMENT ON TABLE public.admin_invitations IS 'Undangan pendaftaran admin sekali pakai (24 jam). Hanya menyimpan SHA-256 token_hash.';

CREATE INDEX IF NOT EXISTS idx_admin_invitations_email_lower ON public.admin_invitations ((lower(email)));
CREATE INDEX IF NOT EXISTS idx_admin_invitations_created_at ON public.admin_invitations (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_created_by ON public.admin_invitations (created_by);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_claimed_by ON public.admin_invitations (claimed_by);
CREATE INDEX IF NOT EXISTS idx_admin_invitations_revoked_by ON public.admin_invitations (revoked_by);

ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_invitations TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admin_invitations'
      AND policyname = 'admin_invitations_select_admin_only'
  ) THEN
    CREATE POLICY admin_invitations_select_admin_only ON public.admin_invitations
      FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- 2. Tabel internal pencatat batas laju (rate limit) pemeriksaan & klaim undangan/MFA
CREATE TABLE IF NOT EXISTS public.admin_invite_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_hash text NOT NULL CHECK (char_length(trim(client_hash)) BETWEEN 1 AND 128),
  action text NOT NULL CHECK (action IN ('peek', 'claim', 'mfa_backup')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_invite_attempts_lookup
  ON public.admin_invite_attempts (client_hash, action, created_at DESC);

ALTER TABLE public.admin_invite_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_invite_attempts FROM PUBLIC, anon, authenticated;

-- 3. Tabel kode cadangan MFA sekali pakai (disimpan sebagai hash SHA-256)
CREATE TABLE IF NOT EXISTS public.admin_mfa_backup_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  code_hash text NOT NULL CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code_hash)
);

CREATE INDEX IF NOT EXISTS idx_admin_mfa_backup_codes_user ON public.admin_mfa_backup_codes (user_id);

ALTER TABLE public.admin_mfa_backup_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_mfa_backup_codes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_mfa_backup_codes TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admin_mfa_backup_codes'
      AND policyname = 'admin_mfa_backup_codes_select_own_admin'
  ) THEN
    CREATE POLICY admin_mfa_backup_codes_select_own_admin ON public.admin_mfa_backup_codes
      FOR SELECT TO authenticated
      USING (
        user_id = (SELECT auth.uid())
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = (SELECT auth.uid())
            AND p.role = 'admin'::public.user_role
        )
      );
  END IF;
END
$$;

-- 4. Fungsi bootstrap undangan admin pertama (KHUSUS SQL Editor pemilik;
--    di-REVOKE dari PUBLIC, anon, authenticated dan menolak bila sudah ada admin)
CREATE OR REPLACE FUNCTION public.bootstrap_first_admin_invitation(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_token text;
  v_token_hash text;
  v_id uuid;
  v_expires_at timestamptz;
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin') OR (SELECT auth.uid()) IS NOT NULL THEN
    RAISE EXCEPTION 'Forbidden: fungsi bootstrap hanya dapat dijalankan langsung oleh pemilik di SQL Editor.'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles WHERE role = 'admin'::public.user_role
  ) THEN
    RAISE EXCEPTION 'Bootstrap ditolak: akun admin sudah ada. Buat undangan berikutnya melalui /admin/pengguna dengan MFA.'
      USING ERRCODE = 'P0001';
  END IF;

  v_email := lower(trim(COALESCE(p_email, '')));
  IF char_length(v_email) < 3 OR char_length(v_email) > 160 OR v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Alamat email undangan tidak valid.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.admin_invitations
  SET revoked_at = now()
  WHERE lower(email) = v_email
    AND used_at IS NULL
    AND revoked_at IS NULL;

  v_token := lower(encode(extensions.gen_random_bytes(32), 'hex'));
  v_token_hash := encode(extensions.digest(v_token::bytea, 'sha256'), 'hex');
  v_expires_at := now() + interval '24 hours';

  INSERT INTO public.admin_invitations (email, token_hash, created_by, expires_at)
  VALUES (v_email, v_token_hash, NULL, v_expires_at)
  RETURNING id INTO v_id;

  PERFORM public.log_admin_action(
    'admin_invite.bootstrap',
    'admin_invitation',
    v_id::text,
    format('Bootstrap undangan admin pertama untuk %s (24 jam)', v_email),
    NULL,
    jsonb_build_object('email', v_email, 'expires_at', v_expires_at)
  );

  RETURN jsonb_build_object(
    'id', v_id,
    'email', v_email,
    'token', v_token,
    'invite_path', '/daftar?token=' || v_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_first_admin_invitation(text) FROM PUBLIC, anon, authenticated;

-- 5. RPC admin_create_invitation(p_email): WAJIB admin ber-MFA (AAL2)
CREATE OR REPLACE FUNCTION public.admin_create_invitation(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid;
  v_email text;
  v_recent_count integer;
  v_token text;
  v_token_hash text;
  v_id uuid;
  v_expires_at timestamptz;
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL
     OR NOT public.is_admin()
     OR COALESCE((SELECT auth.jwt() ->> 'aal'), '') <> 'aal2' THEN
    RAISE EXCEPTION 'Forbidden: pembuatan undangan admin wajib sesi admin terverifikasi MFA (AAL2).'
      USING ERRCODE = '42501';
  END IF;

  v_email := lower(trim(COALESCE(p_email, '')));
  IF char_length(v_email) < 3 OR char_length(v_email) > 160 OR v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Alamat email calon admin tidak valid.' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.admin_invitations
  WHERE created_at >= (now() - interval '1 hour');

  IF v_recent_count >= 15 THEN
    RAISE EXCEPTION 'Batas laju tercapai: maksimal 15 undangan admin per jam.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE lower(trim(u.email)) = v_email
      AND p.role = 'admin'::public.user_role
  ) THEN
    RAISE EXCEPTION 'Email tersebut sudah terdaftar sebagai admin aktif.' USING ERRCODE = 'P0001';
  END IF;

  -- Batalkan undangan lama yang belum dipakai untuk email yang sama
  UPDATE public.admin_invitations
  SET revoked_at = now(),
      revoked_by = v_actor
  WHERE lower(email) = v_email
    AND used_at IS NULL
    AND revoked_at IS NULL;

  v_token := lower(encode(extensions.gen_random_bytes(32), 'hex'));
  v_token_hash := encode(extensions.digest(v_token::bytea, 'sha256'), 'hex');
  v_expires_at := now() + interval '24 hours';

  INSERT INTO public.admin_invitations (email, token_hash, created_by, expires_at)
  VALUES (v_email, v_token_hash, v_actor, v_expires_at)
  RETURNING id INTO v_id;

  PERFORM public.log_admin_action(
    'admin_invite.create',
    'admin_invitation',
    v_id::text,
    format('Buat undangan admin untuk %s (berlaku 24 jam)', v_email),
    NULL,
    jsonb_build_object('email', v_email, 'expires_at', v_expires_at)
  );

  RETURN jsonb_build_object(
    'id', v_id,
    'email', v_email,
    'token', v_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_invitation(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_invitation(text) TO authenticated;

-- 6. RPC admin_revoke_invitation(p_invitation_id): WAJIB admin ber-MFA (AAL2)
CREATE OR REPLACE FUNCTION public.admin_revoke_invitation(p_invitation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid;
  v_email text;
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL
     OR NOT public.is_admin()
     OR COALESCE((SELECT auth.jwt() ->> 'aal'), '') <> 'aal2' THEN
    RAISE EXCEPTION 'Forbidden: pembatalan undangan admin wajib sesi admin terverifikasi MFA (AAL2).'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.admin_invitations
  SET revoked_at = now(),
      revoked_by = v_actor
  WHERE id = p_invitation_id
    AND used_at IS NULL
    AND revoked_at IS NULL
  RETURNING email INTO v_email;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Undangan tidak ditemukan, sudah terpakai, atau sudah dibatalkan.'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.log_admin_action(
    'admin_invite.revoke',
    'admin_invitation',
    p_invitation_id::text,
    format('Batalkan undangan admin untuk %s', v_email),
    NULL,
    jsonb_build_object('email', v_email, 'revoked_at', now())
  );

  RETURN jsonb_build_object('revoked', true, 'id', p_invitation_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revoke_invitation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_invitation(uuid) TO authenticated;

-- 7. RPC peek_admin_invitation(p_token, p_client_hash):
--    Memeriksa validitas token (SHA-256) di server dengan batas laju IP hash.
--    Mengembalikan email terkunci HANYA bila token 256-bit cocok, belum dipakai,
--    belum dibatalkan, dan belum lewat 24 jam.
CREATE OR REPLACE FUNCTION public.peek_admin_invitation(
  p_token text,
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
  v_clean_token text;
  v_token_hash text;
  v_email text;
  v_expires_at timestamptz;
BEGIN
  v_hash := left(COALESCE(NULLIF(trim(p_client_hash), ''), 'anon_default'), 128);

  SELECT count(*) INTO v_hash_count
  FROM public.admin_invite_attempts
  WHERE client_hash = v_hash
    AND action = 'peek'
    AND created_at >= (now() - interval '15 minutes');

  SELECT count(*) INTO v_global_count
  FROM public.admin_invite_attempts
  WHERE action = 'peek'
    AND created_at >= (now() - interval '15 minutes');

  IF v_hash_count >= 15 OR v_global_count >= 150 THEN
    RETURN jsonb_build_object('valid', false, 'rate_limited', true);
  END IF;

  INSERT INTO public.admin_invite_attempts (client_hash, action)
  VALUES (v_hash, 'peek');

  v_clean_token := lower(trim(COALESCE(p_token, '')));
  IF v_clean_token !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('valid', false, 'rate_limited', false);
  END IF;

  v_token_hash := encode(extensions.digest(v_clean_token::bytea, 'sha256'), 'hex');

  SELECT i.email, i.expires_at
  INTO v_email, v_expires_at
  FROM public.admin_invitations i
  WHERE i.token_hash = v_token_hash
    AND i.used_at IS NULL
    AND i.revoked_at IS NULL
    AND i.expires_at > now();

  IF v_email IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'rate_limited', false);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'rate_limited', false,
    'email', v_email,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.peek_admin_invitation(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.peek_admin_invitation(text, text) TO anon, authenticated;

-- 8. RPC claim_admin_invitation(p_token, p_client_hash):
--    Satu-satunya jalur pemberian peran 'admin' dari undangan.
--    Memverifikasi: sesi login (auth.uid), batas laju, email sudah terverifikasi
--    di auth.users (email_confirmed_at IS NOT NULL), email cocok persis dengan
--    undangan, token belum kedaluwarsa, belum dibatalkan, dan belum pernah dipakai.
CREATE OR REPLACE FUNCTION public.claim_admin_invitation(
  p_token text,
  p_client_hash text DEFAULT 'unknown'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_hash text;
  v_attempt_count integer;
  v_clean_token text;
  v_token_hash text;
  v_user_email text;
  v_email_confirmed_at timestamptz;
  v_inv public.admin_invitations%ROWTYPE;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'unauthenticated');
  END IF;

  v_hash := left(COALESCE(NULLIF(trim(p_client_hash), ''), v_uid::text), 128);

  SELECT count(*) INTO v_attempt_count
  FROM public.admin_invite_attempts
  WHERE client_hash IN (v_hash, v_uid::text)
    AND action = 'claim'
    AND created_at >= (now() - interval '15 minutes');

  IF v_attempt_count >= 8 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited');
  END IF;

  INSERT INTO public.admin_invite_attempts (client_hash, action)
  VALUES (v_hash, 'claim');

  v_clean_token := lower(trim(COALESCE(p_token, '')));
  IF v_clean_token !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_token');
  END IF;

  SELECT lower(trim(u.email)), u.email_confirmed_at
  INTO v_user_email, v_email_confirmed_at
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_user_email IS NULL OR v_email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_unverified');
  END IF;

  v_token_hash := encode(extensions.digest(v_clean_token::bytea, 'sha256'), 'hex');

  SELECT *
  INTO v_inv
  FROM public.admin_invitations
  WHERE token_hash = v_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_token');
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'revoked_token');
  END IF;

  IF v_inv.used_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'token_already_used');
  END IF;

  IF v_inv.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'token_expired');
  END IF;

  IF lower(trim(v_inv.email)) <> v_user_email THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_mismatch');
  END IF;

  UPDATE public.admin_invitations
  SET used_at = now(),
      claimed_by = v_uid
  WHERE id = v_inv.id
    AND used_at IS NULL;

  UPDATE public.profiles
  SET role = 'admin'::public.user_role,
      updated_at = now()
  WHERE id = v_uid;

  -- Pastikan kewajiban MFA admin aktif begitu admin nyata pertama mengklaim undangan
  UPDATE public.app_settings
  SET value = 'true'::jsonb,
      updated_by = v_uid,
      updated_at = now()
  WHERE key = 'admin_mfa_required'
    AND value <> 'true'::jsonb;

  PERFORM public.log_admin_action(
    'admin_invite.claim',
    'admin_invitation',
    v_inv.id::text,
    format('Undangan admin diklaim oleh %s setelah verifikasi email', v_user_email),
    NULL,
    jsonb_build_object('user_id', v_uid, 'email', v_user_email)
  );

  RETURN jsonb_build_object('ok', true, 'email', v_user_email);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_admin_invitation(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_admin_invitation(text, text) TO authenticated;

-- 9. RPC admin_generate_mfa_backup_codes():
--    Membuat 8 kode cadangan sekali pakai (XXXX-XXXX), hanya menyimpan hash SHA-256.
CREATE OR REPLACE FUNCTION public.admin_generate_mfa_backup_codes()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_raw text;
  v_display text;
  v_hash text;
  v_codes text[] := ARRAY[]::text[];
  i integer;
  j integer;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = v_uid AND role = 'admin'::public.user_role
     )
     OR COALESCE((SELECT auth.jwt() ->> 'aal'), '') <> 'aal2' THEN
    RAISE EXCEPTION 'Forbidden: pembuatan kode cadangan MFA wajib sesi admin AAL2.'
      USING ERRCODE = '42501';
  END IF;

  -- Nonaktifkan kode lama yang belum terpakai tanpa DELETE destruktif
  UPDATE public.admin_mfa_backup_codes
  SET used_at = now()
  WHERE user_id = v_uid
    AND used_at IS NULL;

  FOR i IN 1..8 LOOP
    v_bytes := extensions.gen_random_bytes(8);
    v_raw := '';
    FOR j IN 0..7 LOOP
      v_raw := v_raw || substr(v_alphabet, (get_byte(v_bytes, j) % 32) + 1, 1);
    END LOOP;
    v_display := substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4);
    v_hash := encode(extensions.digest((v_uid::text || ':' || v_raw)::bytea, 'sha256'), 'hex');

    INSERT INTO public.admin_mfa_backup_codes (user_id, code_hash)
    VALUES (v_uid, v_hash)
    ON CONFLICT (user_id, code_hash) DO NOTHING;

    v_codes := array_append(v_codes, v_display);
  END LOOP;

  PERFORM public.log_admin_action(
    'admin_mfa.backup_codes_generate',
    'profile',
    v_uid::text,
    'Membuat 8 kode cadangan MFA sekali pakai baru',
    NULL,
    jsonb_build_object('count', 8)
  );

  RETURN jsonb_build_object('codes', to_jsonb(v_codes));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_generate_mfa_backup_codes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_generate_mfa_backup_codes() TO authenticated;

-- 10. RPC admin_verify_mfa_backup_code(p_code):
--     Memvalidasi dan menghanguskan satu kode cadangan MFA sekali pakai (dengan batas laju & audit log).
CREATE OR REPLACE FUNCTION public.admin_verify_mfa_backup_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_attempt_count integer;
  v_clean text;
  v_hash text;
  v_code_id uuid;
  v_remaining integer;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = v_uid AND role = 'admin'::public.user_role
     ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
  END IF;

  SELECT count(*) INTO v_attempt_count
  FROM public.admin_invite_attempts
  WHERE client_hash = v_uid::text
    AND action = 'mfa_backup'
    AND created_at >= (now() - interval '15 minutes');

  IF v_attempt_count >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited');
  END IF;

  INSERT INTO public.admin_invite_attempts (client_hash, action)
  VALUES (v_uid::text, 'mfa_backup');

  v_clean := upper(regexp_replace(COALESCE(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  IF char_length(v_clean) <> 8 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_code');
  END IF;

  v_hash := encode(extensions.digest((v_uid::text || ':' || v_clean)::bytea, 'sha256'), 'hex');

  UPDATE public.admin_mfa_backup_codes
  SET used_at = now()
  WHERE user_id = v_uid
    AND code_hash = v_hash
    AND used_at IS NULL
  RETURNING id INTO v_code_id;

  IF v_code_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_or_used');
  END IF;

  SELECT count(*) INTO v_remaining
  FROM public.admin_mfa_backup_codes
  WHERE user_id = v_uid
    AND used_at IS NULL;

  PERFORM public.log_admin_action(
    'admin_mfa.backup_code_used',
    'profile',
    v_uid::text,
    format('Menggunakan 1 kode cadangan MFA (sisa %s kode)', v_remaining),
    NULL,
    jsonb_build_object('remaining', v_remaining)
  );

  RETURN jsonb_build_object('ok', true, 'remaining', v_remaining);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_verify_mfa_backup_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_verify_mfa_backup_code(text) TO authenticated;
