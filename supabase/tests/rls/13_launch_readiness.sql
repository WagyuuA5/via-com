-- =============================================================================
-- RLS & Functional Test 13: Orphan Files (10B-C) & Launch Readiness (10B-D)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111013';
  v_test_u uuid := '11111111-1111-4111-8111-111111112013';
  v_admin uuid := '22222222-2222-4222-8222-222222222913';
  v_cat uuid;
  v_prod_demo_free uuid;
  v_prod_demo_ref uuid;
  v_prod_real uuid;
  v_rfq_id uuid;
  v_post_demo uuid;
  v_post_md uuid;
  v_res jsonb;
  v_cnt int;

  v_orphan_non_admin_blocked boolean := false;
  v_orphan_ref_not_listed boolean := false;
  v_orphan_young_not_listed boolean := false;
  v_orphan_md_not_listed boolean := false;
  v_orphan_old_listed boolean := false;
  v_purge_non_admin_blocked boolean := false;
  v_purge_aal1_blocked boolean := false;
  v_purge_bad_phrase_blocked boolean := false;
  v_purge_dry_run_no_change boolean := false;
  v_purge_real_deletes_unreferenced_demo boolean := false;
  v_purge_real_deactivates_referenced_demo boolean := false;
  v_purge_real_keeps_real_product boolean := false;
  v_prelaunch_detects_test_and_demo boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'user13@vcom.local', '{}', '{"full_name":"User 13"}', now(), now()),
    (v_test_u, 'authenticated', 'authenticated', 'uji-e2e-13@vcom.local', '{}', '{"full_name":"Uji 13"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'admin13@vcom.local', '{}', '{"full_name":"Admin 13"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_cat FROM public.categories LIMIT 1;

  -- Produk demo bebas, produk demo direferensikan RFQ, dan produk nyata
  INSERT INTO public.products (category_id, name, slug, brand, is_for_sale, sale_price, is_active, is_demo)
  VALUES (v_cat, 'Demo Free 13', 'demo-free-13', 'Lenovo', true, 5000000, true, true) RETURNING id INTO v_prod_demo_free;

  INSERT INTO public.products (category_id, name, slug, brand, is_for_rent, is_active, is_demo)
  VALUES (v_cat, 'Demo Ref 13', 'demo-ref-13', 'Dell', true, true, true) RETURNING id INTO v_prod_demo_ref;

  INSERT INTO public.products (category_id, name, slug, brand, is_for_sale, sale_price, is_active, is_demo)
  VALUES (v_cat, 'Real Prod 13', 'real-prod-13', 'HP', true, 12000000, true, false) RETURNING id INTO v_prod_real;

  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_user, 'PT Ref13', 'User 13', 'u13@vcom.local', '081200000131', 'Jl. Uji 13', 'Jakarta Selatan', 30, 'submitted') RETURNING id INTO v_rfq_id;
  INSERT INTO public.rfq_items (rfq_id, product_id, quantity) VALUES (v_rfq_id, v_prod_demo_ref, 1);

  -- Post demo + post dengan gambar markdown untuk uji orphan files
  INSERT INTO public.posts (title, slug, excerpt, content_md, status, is_demo, author_id)
  VALUES ('Artikel Demo 13', 'artikel-demo-13', 'Ringkasan demo 13 yang cukup panjang untuk validasi.', 'Konten artikel demo 13 yang memiliki panjang lebih dari lima puluh karakter untuk lolos constraint.', 'published', true, v_admin) RETURNING id INTO v_post_demo;

  INSERT INTO public.posts (title, slug, excerpt, content_md, cover_image_path, status, is_demo, author_id)
  VALUES (
    'Artikel MD 13',
    'artikel-md-13',
    'Ringkasan MD 13 yang cukup panjang untuk validasi.',
    'Artikel ini memuat gambar inline markdown ![inline](https://xxygmrowmxiutzynbojl.supabase.co/storage/v1/object/public/blog-images/posts/md-inline-13.png) agar tidak terdeteksi yatim.',
    'posts/cover-ref-13.png',
    'published',
    false,
    v_admin
  ) RETURNING id INTO v_post_md;

  -- Tanam 4 objek di storage.objects bucket blog-images (cover ref, md ref, young orphan, old orphan)
  INSERT INTO storage.objects (bucket_id, name, owner, created_at, metadata)
  VALUES
    ('blog-images', 'posts/cover-ref-13.png', v_admin, now() - interval '48 hours', '{"size": 1000}'::jsonb),
    ('blog-images', 'posts/md-inline-13.png', v_admin, now() - interval '48 hours', '{"size": 1200}'::jsonb),
    ('blog-images', 'posts/young-orphan-13.png', v_admin, now() - interval '1 hour', '{"size": 800}'::jsonb),
    ('blog-images', 'posts/old-orphan-13.png', v_admin, now() - interval '72 hours', '{"size": 2500}'::jsonb);

  -- 1. Non-admin ditolak orphan & purge
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM * FROM public.admin_list_orphan_files('blog-images', 24); EXCEPTION WHEN OTHERS THEN v_orphan_non_admin_blocked := true; END;
  BEGIN PERFORM public.admin_purge_demo_data(true, ''); EXCEPTION WHEN OTHERS THEN v_purge_non_admin_blocked := true; END;
  RESET ROLE;

  -- 2. Admin AAL1 ditolak purge
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_purge_demo_data(true, ''); EXCEPTION WHEN OTHERS THEN v_purge_aal1_blocked := true; END;
  RESET ROLE;

  -- 3. Admin AAL2: uji orphan files
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_cnt FROM public.admin_list_orphan_files('blog-images', 24) WHERE object_path = 'posts/cover-ref-13.png';
  v_orphan_ref_not_listed := (v_cnt = 0);

  SELECT count(*) INTO v_cnt FROM public.admin_list_orphan_files('blog-images', 24) WHERE object_path = 'posts/md-inline-13.png';
  v_orphan_md_not_listed := (v_cnt = 0);

  SELECT count(*) INTO v_cnt FROM public.admin_list_orphan_files('blog-images', 24) WHERE object_path = 'posts/young-orphan-13.png';
  v_orphan_young_not_listed := (v_cnt = 0);

  SELECT count(*) INTO v_cnt FROM public.admin_list_orphan_files('blog-images', 24) WHERE object_path = 'posts/old-orphan-13.png';
  v_orphan_old_listed := (v_cnt = 1);

  -- 4. Uji admin_prelaunch_status mendeteksi akun uji & data demo
  v_res := public.admin_prelaunch_status();
  v_prelaunch_detects_test_and_demo := (
    EXISTS (SELECT 1 FROM jsonb_array_elements(v_res -> 'checks') c WHERE c ->> 'key' = 'no_test_accounts' AND c ->> 'status' = 'block')
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_res -> 'checks') c WHERE c ->> 'key' = 'no_demo_data' AND c ->> 'status' = 'block')
  );

  -- 5. Uji frasa salah ditolak
  BEGIN
    PERFORM public.admin_purge_demo_data(false, 'SALAH');
  EXCEPTION WHEN OTHERS THEN
    v_purge_bad_phrase_blocked := true;
  END;

  -- 6. Dry-run tidak mengubah data
  v_res := public.admin_purge_demo_data(true, '');
  SELECT count(*) INTO v_cnt FROM public.products WHERE id = v_prod_demo_free;
  v_purge_dry_run_no_change := ((v_res ->> 'dry_run')::boolean = true AND v_cnt = 1);

  -- 7. Mode nyata: hapus demo bebas, nonaktifkan demo direferensikan, pertahankan produk nyata
  v_res := public.admin_purge_demo_data(false, 'HAPUS DATA DEMO');
  SELECT count(*) INTO v_cnt FROM public.products WHERE id = v_prod_demo_free;
  v_purge_real_deletes_unreferenced_demo := (v_cnt = 0);

  SELECT (is_active = false) INTO v_purge_real_deactivates_referenced_demo FROM public.products WHERE id = v_prod_demo_ref;
  SELECT (is_active = true) INTO v_purge_real_keeps_real_product FROM public.products WHERE id = v_prod_real;
  RESET ROLE;

  v_report := jsonb_build_object(
    '01_orphan_non_admin_blocked', CASE WHEN v_orphan_non_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '02_orphan_referenced_cover_excluded', CASE WHEN v_orphan_ref_not_listed THEN 'PASS' ELSE 'FAIL' END,
    '03_orphan_markdown_image_excluded', CASE WHEN v_orphan_md_not_listed THEN 'PASS' ELSE 'FAIL' END,
    '04_orphan_young_file_excluded', CASE WHEN v_orphan_young_not_listed THEN 'PASS' ELSE 'FAIL' END,
    '05_orphan_old_unreferenced_listed', CASE WHEN v_orphan_old_listed THEN 'PASS' ELSE 'FAIL' END,
    '06_purge_non_admin_blocked', CASE WHEN v_purge_non_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '07_purge_aal1_blocked', CASE WHEN v_purge_aal1_blocked THEN 'PASS' ELSE 'FAIL' END,
    '08_purge_wrong_phrase_blocked', CASE WHEN v_purge_bad_phrase_blocked THEN 'PASS' ELSE 'FAIL' END,
    '09_purge_dry_run_no_mutation', CASE WHEN v_purge_dry_run_no_change THEN 'PASS' ELSE 'FAIL' END,
    '10_purge_real_deletes_unreferenced_demo', CASE WHEN v_purge_real_deletes_unreferenced_demo THEN 'PASS' ELSE 'FAIL' END,
    '11_purge_real_deactivates_referenced_demo', CASE WHEN v_purge_real_deactivates_referenced_demo THEN 'PASS' ELSE 'FAIL' END,
    '12_purge_real_keeps_real_product', CASE WHEN v_purge_real_keeps_real_product THEN 'PASS' ELSE 'FAIL' END,
    '13_prelaunch_status_detects_test_and_demo', CASE WHEN v_prelaunch_detects_test_and_demo THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
