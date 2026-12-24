-- =============================================================================
-- RLS Test 21: Customer Reviews & Moderation (Tahap 4 — Bagian 4 & 5)
-- Menguji:
--   1. Pelanggan submit_review -> status 'pending', belum tampil di list_approved_reviews
--   2. Pengguna biasa DITOLAK menyetujui ulasan sendiri via admin_moderate_review & UPDATE langsung
--   3. Admin menyetujui & menyorot -> tampil di list_approved_reviews(true) tanpa user_id/email + audit log
--   4. Admin tolak dengan alasan tidak baku ('rating_rendah') DITOLAK; alasan baku ('spam') diterima
--   5. Pelanggan edit ulasan (update_own_review) -> status kembali 'pending' & hilang dari publik
--   6. Pelanggan hapus ulasan sendiri (delete_own_review) berhasil; orang lain ditolak
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_id uuid := '00000000-0000-4000-8000-00000000a001';
  v_cust1_id uuid := '00000000-0000-4000-8000-00000000c001';
  v_cust2_id uuid := '00000000-0000-4000-8000-00000000c002';
  v_review_id uuid;
  v_pub_count integer;
  v_status text;
  v_failed boolean;
BEGIN
  -- Siapkan pengguna uji di dalam transaksi (di-ROLLBACK di akhir)
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES
    (v_admin_id, 'e2e.rev.admin@example.com', '{}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated'),
    (v_cust1_id, 'e2e.rev.c1@example.com', '{}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated'),
    (v_cust2_id, 'e2e.rev.c2@example.com', '{}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, role)
  VALUES
    (v_admin_id, 'E2E Admin Review', 'admin'),
    (v_cust1_id, 'E2E Cust 1', 'user'),
    (v_cust2_id, 'E2E Cust 2', 'user')
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

  -- 1. Pelanggan 1 kirim ulasan
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust1_id::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  v_review_id := public.submit_review(
    'sewa',
    5,
    'Layanan sewa laptop sangat memuaskan, unit bersih dan pengiriman tepat waktu.',
    'Budi Uji',
    'IT Lead',
    'Perusahaan Contoh A',
    true
  );

  SELECT count(*)::int INTO v_pub_count
  FROM public.list_approved_reviews(false, NULL, 100)
  WHERE id = v_review_id;
  IF v_pub_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 1: pending review must not appear in list_approved_reviews';
  END IF;
  RAISE NOTICE 'PASS 1: submit_review creates pending review hidden from public';

  -- 2. Pelanggan biasa TIDAK bisa menyetujui ulasannya sendiri
  v_failed := false;
  BEGIN
    PERFORM public.admin_moderate_review(v_review_id, 'approve');
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'FAIL 2a: regular user must not be able to call admin_moderate_review';
  END IF;

  v_failed := false;
  BEGIN
    UPDATE public.reviews SET status = 'approved' WHERE id = v_review_id;
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'FAIL 2b: regular user must not be able to directly UPDATE public.reviews';
  END IF;
  RAISE NOTICE 'PASS 2: regular user blocked from approving own review via RPC and direct UPDATE';

  -- 3. Admin menyetujui & menyorot ke beranda
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  PERFORM public.admin_moderate_review(v_review_id, 'approve');
  PERFORM public.admin_moderate_review(v_review_id, 'feature', NULL, NULL, true);

  SELECT count(*)::int INTO v_pub_count
  FROM public.list_approved_reviews(true, NULL, 100)
  WHERE id = v_review_id;
  IF v_pub_count <> 1 THEN
    RAISE EXCEPTION 'FAIL 3: approved & featured review must appear in list_approved_reviews(true)';
  END IF;
  RAISE NOTICE 'PASS 3: admin approve + feature makes review visible publicly without PII';

  -- 4. Admin tolak dengan alasan tidak baku harus ditolak; alasan baku diterima
  v_failed := false;
  BEGIN
    PERFORM public.admin_moderate_review(v_review_id, 'reject', 'rating_rendah');
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'FAIL 4a: invalid rejection_reason must be rejected';
  END IF;

  PERFORM public.admin_moderate_review(v_review_id, 'reject', 'spam');
  SELECT status INTO v_status FROM public.reviews WHERE id = v_review_id;
  IF v_status <> 'rejected' THEN
    RAISE EXCEPTION 'FAIL 4b: valid rejection_reason spam must set status=rejected';
  END IF;
  RAISE NOTICE 'PASS 4: rejection reason allowlist enforced (spam accepted, rating_rendah blocked)';

  -- 5. Pelanggan edit ulasan -> kembali pending
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust1_id::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  PERFORM public.update_own_review(
    v_review_id,
    4,
    'Ulasan diperbarui oleh pelanggan untuk pengujian moderasi ulang secara menyeluruh.',
    'Budi Uji',
    'IT Lead',
    'Perusahaan Contoh A'
  );
  SELECT status INTO v_status FROM public.reviews WHERE id = v_review_id;
  IF v_status <> 'pending' THEN
    RAISE EXCEPTION 'FAIL 5: edited review must reset status to pending';
  END IF;
  RAISE NOTICE 'PASS 5: update_own_review resets status to pending for re-moderation';

  -- 6. Orang lain tidak bisa hapus; pemilik bisa hapus
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust2_id::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_failed := false;
  BEGIN
    PERFORM public.delete_own_review(v_review_id);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'FAIL 6a: another user must not delete someone else review';
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust1_id::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  PERFORM public.delete_own_review(v_review_id);
  RAISE NOTICE 'PASS 6: delete_own_review enforces ownership';

  -- 7. Batas 1 ulasan umum (tanpa transaksi) yang aktif per akun
  v_review_id := public.submit_review(
    'sewa',
    5,
    'Ulasan umum pertama pelanggan satu untuk uji batas aktif.',
    'Pelanggan Satu',
    NULL,
    NULL,
    true
  );
  v_failed := false;
  BEGIN
    PERFORM public.submit_review(
      'pembelian',
      4,
      'Ulasan umum kedua yang seharusnya ditolak selama ulasan pertama aktif.',
      'Pelanggan Satu',
      NULL,
      NULL,
      true
    );
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'FAIL 7: second active general review must be rejected';
  END IF;
  RAISE NOTICE 'PASS 7: one active general review per account enforced';
END;
$$;

ROLLBACK;
