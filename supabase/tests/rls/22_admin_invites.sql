-- =============================================================================
-- RLS & Security Test 22: Undangan Daftar Admin & Kode Cadangan MFA (Rollback-Safe)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- Menguji seluruh kasus wajib Fase 22:
-- 1. Tanpa undangan / token palsu -> DITOLAK (role tetap 'user')
-- 2. Token kedaluwarsa (> 24 jam) -> DITOLAK (role tetap 'user')
-- 3. Token dibatalkan (admin_revoke_invitation) -> DITOLAK (role tetap 'user')
-- 4. Email belum terverifikasi (email_confirmed_at IS NULL) -> DITOLAK
-- 5. Email beda (pelanggan lain memakai token valid milik email undangan) -> DITOLAK
-- 6. Pelanggan mencoba menjadi admin (metadata signUp, UPDATE profiles, create invite) -> DITOLAK
-- 7. Admin AAL1 tanpa MFA mencoba membuat undangan -> DITOLAK
-- 8. Klaim valid sekali pakai berhasil menaikkan role ke 'admin' + audit log,
--    dan percobaan pakai kedua kali -> DITOLAK (token_already_used)
-- 9. Kode cadangan MFA: dibuat di AAL2, berlaku sekali pakai, percobaan ke-2 DITOLAK
-- =============================================================================
DO $$
DECLARE
  v_admin uuid := '22222222-2222-4222-8222-222222222201';
  v_invited uuid := '22222222-2222-4222-8222-222222222202';
  v_attacker uuid := '22222222-2222-4222-8222-222222222203';
  v_unverified uuid := '22222222-2222-4222-8222-222222222204';

  v_inv_res jsonb;
  v_token_valid text;
  v_inv_id_valid uuid;

  v_inv_exp jsonb;
  v_token_exp text;
  v_inv_id_exp uuid;

  v_inv_rev jsonb;
  v_token_rev text;
  v_inv_id_rev uuid;

  v_inv_unver jsonb;
  v_token_unver text;

  v_peek_res jsonb;
  v_claim_res jsonb;
  v_backup_res jsonb;
  v_first_code text;

  v_no_invite_rejected boolean := false;
  v_expired_rejected boolean := false;
  v_revoked_rejected boolean := false;
  v_unverified_email_rejected boolean := false;
  v_wrong_email_rejected boolean := false;
  v_customer_self_promote_rejected boolean := false;
  v_customer_create_invite_rejected boolean := false;
  v_aal1_create_invite_rejected boolean := false;
  v_valid_claim_promoted boolean := false;
  v_reuse_rejected boolean := false;
  v_raw_token_never_stored boolean := false;
  v_audit_logged boolean := false;
  v_backup_code_single_use boolean := false;

  v_report jsonb;
BEGIN
  -- Siapkan akun uji dalam transaksi rollback-safe
  INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_admin, 'authenticated', 'authenticated', 'e2e_f22_admin@vcom.local', now(), '{}', '{"full_name":"Admin Utama"}', now(), now()),
    (v_invited, 'authenticated', 'authenticated', 'e2e_f22_calon@vcom.local', now(), '{}', '{"full_name":"Calon Admin","role":"admin"}', now(), now()),
    (v_attacker, 'authenticated', 'authenticated', 'e2e_f22_pelanggan@vcom.local', now(), '{}', '{"full_name":"Pelanggan Biasa","role":"admin"}', now(), now()),
    (v_unverified, 'authenticated', 'authenticated', 'e2e_f22_belumverif@vcom.local', NULL, '{}', '{"full_name":"Belum Verif"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;

  -- Pastikan metadata "role":"admin" saat pendaftaran pelanggan DIABAIKAN oleh handle_new_user
  IF (SELECT role FROM public.profiles WHERE id = v_attacker) = 'user'::public.user_role
     AND (SELECT role FROM public.profiles WHERE id = v_invited) = 'user'::public.user_role THEN
    v_customer_self_promote_rejected := true;
  END IF;

  -- Pelanggan biasa mencoba UPDATE profiles.role = 'admin' dan memanggil admin_create_invitation
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_attacker::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_attacker;
    v_customer_self_promote_rejected := false;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  BEGIN
    PERFORM public.admin_create_invitation('e2e_f22_hack@vcom.local');
  EXCEPTION WHEN OTHERS THEN
    v_customer_create_invite_rejected := true;
  END;

  -- 1. Tanpa undangan / token palsu -> DITOLAK
  v_claim_res := public.claim_admin_invitation(repeat('a', 64), 'e2e-hash-no-invite');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'invalid_token'
     AND (SELECT role FROM public.profiles WHERE id = v_attacker) = 'user'::public.user_role THEN
    v_no_invite_rejected := true;
  END IF;
  RESET ROLE;

  -- 7. Admin AAL1 (tanpa MFA) mencoba membuat undangan -> DITOLAK
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_create_invitation('e2e_f22_calon@vcom.local');
  EXCEPTION WHEN OTHERS THEN
    v_aal1_create_invite_rejected := true;
  END;
  RESET ROLE;

  -- Buat undangan resmi sebagai Admin AAL2 (ber-MFA)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  -- Undangan untuk skenario kedaluwarsa
  v_inv_exp := public.admin_create_invitation('e2e_f22_exp@vcom.local');
  v_token_exp := v_inv_exp ->> 'token';
  v_inv_id_exp := (v_inv_exp ->> 'id')::uuid;

  -- Undangan untuk skenario dibatalkan
  v_inv_rev := public.admin_create_invitation('e2e_f22_rev@vcom.local');
  v_token_rev := v_inv_rev ->> 'token';
  v_inv_id_rev := (v_inv_rev ->> 'id')::uuid;
  PERFORM public.admin_revoke_invitation(v_inv_id_rev);

  -- Undangan untuk skenario email belum diverifikasi
  v_inv_unver := public.admin_create_invitation('e2e_f22_belumverif@vcom.local');
  v_token_unver := v_inv_unver ->> 'token';

  -- Undangan valid untuk calon admin
  v_inv_res := public.admin_create_invitation('e2e_f22_calon@vcom.local');
  v_token_valid := v_inv_res ->> 'token';
  v_inv_id_valid := (v_inv_res ->> 'id')::uuid;
  RESET ROLE;

  -- Pastikan token mentah TIDAK PERNAH disimpan di tabel admin_invitations
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_invitations WHERE token_hash = v_token_valid
  ) AND EXISTS (
    SELECT 1 FROM public.admin_invitations
    WHERE id = v_inv_id_valid
      AND token_hash = encode(extensions.digest(v_token_valid::bytea, 'sha256'), 'hex')
  ) THEN
    v_raw_token_never_stored := true;
  END IF;

  -- Majukan waktu kedaluwarsa undangan exp ke masa lalu (> 24 jam)
  UPDATE public.admin_invitations
  SET created_at = now() - interval '26 hours',
      expires_at = now() - interval '2 hours'
  WHERE id = v_inv_id_exp;

  -- 2. Token kedaluwarsa -> peek valid=false & claim DITOLAK
  SET LOCAL ROLE anon;
  v_peek_res := public.peek_admin_invitation(v_token_exp, 'e2e-hash-peek');
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_attacker::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_claim_res := public.claim_admin_invitation(v_token_exp, 'e2e-hash-exp');
  IF COALESCE((v_peek_res ->> 'valid')::boolean, true) = false
     AND COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'token_expired' THEN
    v_expired_rejected := true;
  END IF;

  -- 3. Token dibatalkan -> claim DITOLAK
  v_claim_res := public.claim_admin_invitation(v_token_rev, 'e2e-hash-rev');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'revoked_token' THEN
    v_revoked_rejected := true;
  END IF;

  -- 5. Email beda (pelanggan lain mencoba klaim token aktif milik e2e_f22_calon@vcom.local) -> DITOLAK
  v_claim_res := public.claim_admin_invitation(v_token_valid, 'e2e-hash-mismatch');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'email_mismatch'
     AND (SELECT role FROM public.profiles WHERE id = v_attacker) = 'user'::public.user_role THEN
    v_wrong_email_rejected := true;
  END IF;
  RESET ROLE;

  -- 4. Email belum terverifikasi (email_confirmed_at IS NULL) -> DITOLAK walau token & email cocok
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_unverified::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_claim_res := public.claim_admin_invitation(v_token_unver, 'e2e-hash-unver');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'email_unverified'
     AND (SELECT role FROM public.profiles WHERE id = v_unverified) = 'user'::public.user_role THEN
    v_unverified_email_rejected := true;
  END IF;
  RESET ROLE;

  -- 8a. Klaim valid pertama oleh pemilik email terverifikasi -> DITERIMA & role naik ke 'admin'
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_invited::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_claim_res := public.claim_admin_invitation(v_token_valid, 'e2e-hash-valid');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, false) = true
     AND (SELECT role FROM public.profiles WHERE id = v_invited) = 'admin'::public.user_role THEN
    v_valid_claim_promoted := true;
  END IF;

  -- 8b. Dipakai dua kali -> DITOLAK (token_already_used) dan peek menjadi valid=false
  v_claim_res := public.claim_admin_invitation(v_token_valid, 'e2e-hash-valid-2');
  v_peek_res := public.peek_admin_invitation(v_token_valid, 'e2e-hash-peek-2');
  IF COALESCE((v_claim_res ->> 'ok')::boolean, true) = false
     AND (v_claim_res ->> 'code') = 'token_already_used'
     AND COALESCE((v_peek_res ->> 'valid')::boolean, true) = false THEN
    v_reuse_rejected := true;
  END IF;
  RESET ROLE;

  -- 9. Kode cadangan MFA sekali pakai oleh admin baru setelah sesi AAL2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_invited::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_backup_res := public.admin_generate_mfa_backup_codes();
  v_first_code := (v_backup_res -> 'codes') ->> 0;
  IF v_first_code IS NOT NULL
     AND COALESCE((public.admin_verify_mfa_backup_code(v_first_code) ->> 'ok')::boolean, false) = true
     AND COALESCE((public.admin_verify_mfa_backup_code(v_first_code) ->> 'ok')::boolean, true) = false THEN
    v_backup_code_single_use := true;
  END IF;
  RESET ROLE;

  -- Verifikasi pencatatan admin_audit_logs
  IF EXISTS (
    SELECT 1 FROM public.admin_audit_logs
    WHERE action = 'admin_invite.create' AND entity_id = v_inv_id_valid::text
  ) AND EXISTS (
    SELECT 1 FROM public.admin_audit_logs
    WHERE action = 'admin_invite.claim' AND entity_id = v_inv_id_valid::text
  ) AND EXISTS (
    SELECT 1 FROM public.admin_audit_logs
    WHERE action = 'admin_invite.revoke' AND entity_id = v_inv_id_rev::text
  ) THEN
    v_audit_logged := true;
  END IF;

  v_report := jsonb_build_object(
    '01_no_invite_rejected', CASE WHEN v_no_invite_rejected THEN 'PASS' ELSE 'FAIL' END,
    '02_expired_token_rejected', CASE WHEN v_expired_rejected THEN 'PASS' ELSE 'FAIL' END,
    '03_revoked_token_rejected', CASE WHEN v_revoked_rejected THEN 'PASS' ELSE 'FAIL' END,
    '04_unverified_email_rejected', CASE WHEN v_unverified_email_rejected THEN 'PASS' ELSE 'FAIL' END,
    '05_wrong_email_rejected', CASE WHEN v_wrong_email_rejected THEN 'PASS' ELSE 'FAIL' END,
    '06_customer_self_promote_rejected', CASE WHEN v_customer_self_promote_rejected AND v_customer_create_invite_rejected THEN 'PASS' ELSE 'FAIL' END,
    '07_aal1_create_invite_rejected', CASE WHEN v_aal1_create_invite_rejected THEN 'PASS' ELSE 'FAIL' END,
    '08_valid_claim_promoted_once', CASE WHEN v_valid_claim_promoted THEN 'PASS' ELSE 'FAIL' END,
    '09_second_use_rejected', CASE WHEN v_reuse_rejected THEN 'PASS' ELSE 'FAIL' END,
    '10_raw_token_never_stored', CASE WHEN v_raw_token_never_stored THEN 'PASS' ELSE 'FAIL' END,
    '11_audit_log_recorded', CASE WHEN v_audit_logged THEN 'PASS' ELSE 'FAIL' END,
    '12_mfa_backup_code_single_use', CASE WHEN v_backup_code_single_use THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
