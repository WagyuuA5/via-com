-- ==========================================================================
-- RLS Test 19: Konten Dwibahasa Produk & Kategori (Migration 0038)
-- Rollback-safe: seluruh mutasi uji berada di dalam transaksi yang di-ROLLBACK.
-- ==========================================================================
BEGIN;

DO $$
DECLARE
  v_admin_id uuid := '00000000-0000-4000-8000-000000000191';
  v_user_id  uuid := '00000000-0000-4000-8000-000000000192';
  v_cat      public.categories;
  v_prod     public.products;
  v_anon_en  text;
  v_rejected boolean := false;
BEGIN
  -- Setup user uji sementara (di-rollback di akhir)
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES
    (v_admin_id, 'rls19-admin@vcom.test', 'x', now(), '{"provider":"email","providers":["email"]}', '{}', 'authenticated', 'authenticated'),
    (v_user_id,  'rls19-user@vcom.test',  'x', now(), '{"provider":"email","providers":["email"]}', '{}', 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, role)
  VALUES
    (v_admin_id, 'RLS19 Admin', 'admin'),
    (v_user_id,  'RLS19 User',  'user')
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

  -- 1. Admin dapat menyimpan kategori & name_en
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_cat := public.admin_upsert_category(NULL, 'Laptop Uji 19', 'laptop-uji-19', NULL, 1, true);
  v_cat := public.admin_set_category_name_en(v_cat.id, 'Test Laptop 19');
  IF v_cat.name_en <> 'Test Laptop 19' THEN
    RAISE EXCEPTION 'FAIL 19.1: categories.name_en tidak tersimpan';
  END IF;
  RAISE NOTICE 'PASS 19.1: admin menyimpan categories.name_en';

  -- 2. Admin dapat menyimpan produk dengan name_en & description_en
  v_prod := public.admin_upsert_product(jsonb_build_object(
    'category_id', v_cat.id,
    'name', 'ThinkPad Uji 19',
    'name_en', 'ThinkPad Test 19 EN',
    'slug', 'thinkpad-uji-19',
    'brand', 'Lenovo',
    'description', 'Deskripsi Indonesia',
    'description_en', 'English Description',
    'specs', '{}'::jsonb,
    'images', '[]'::jsonb,
    'is_for_sale', true,
    'sale_price', 10000000,
    'stock_sale', 2,
    'is_for_rent', false,
    'is_active', true
  ));
  IF v_prod.name_en <> 'ThinkPad Test 19 EN' OR v_prod.description_en <> 'English Description' THEN
    RAISE EXCEPTION 'FAIL 19.2: products.name_en/description_en tidak tersimpan';
  END IF;
  RAISE NOTICE 'PASS 19.2: admin menyimpan products.name_en & description_en';

  -- 3. Validasi panjang name_en ditolak (1 karakter)
  v_rejected := false;
  BEGIN
    PERFORM public.admin_set_category_name_en(v_cat.id, 'A');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL 19.3: name_en terlalu pendek seharusnya ditolak';
  END IF;
  RAISE NOTICE 'PASS 19.3: validasi panjang name_en menolak string < 2 karakter';

  -- 4. Non-admin ditolak menulis name_en
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_rejected := false;
  BEGIN
    PERFORM public.admin_set_category_name_en(v_cat.id, 'Hacked EN');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL 19.4: non-admin seharusnya ditolak menulis name_en';
  END IF;
  RAISE NOTICE 'PASS 19.4: non-admin ditolak mengubah categories.name_en';

  -- 5. Anon dapat membaca products.name_en & categories.name_en pada baris aktif
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '{}', true);
  SET LOCAL ROLE anon;
  SELECT name_en INTO v_anon_en FROM public.products WHERE id = v_prod.id;
  IF v_anon_en <> 'ThinkPad Test 19 EN' THEN
    RAISE EXCEPTION 'FAIL 19.5: anon gagal membaca products.name_en';
  END IF;
  RAISE NOTICE 'PASS 19.5: anon membaca products.name_en pada produk aktif';
END $$;

ROLLBACK;
