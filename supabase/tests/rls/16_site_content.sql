-- =============================================================================
-- RLS & Functional Test 16: WhatsApp Contacts (11B) & Site Content CMS (11C)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111016';
  v_admin uuid := '22222222-2222-4222-8222-222222222916';
  v_faq_active_id uuid;
  v_faq_inactive_id uuid;
  v_logo_active_id uuid;
  v_logo_inactive_id uuid;
  v_testi_active_id uuid;
  v_testi_draft_id uuid;
  v_prod_id uuid;
  v_cnt int;
  v_audit_cnt int;

  c_wa_non_admin_blocked boolean := false;
  c_wa_invalid_rejected boolean := false;
  c_wa_admin_saved boolean := false;
  c_block_whitelist_enforced boolean := false;
  c_block_hero_saved boolean := false;
  c_banner_window_rls boolean := false;
  c_faq_anon_active_only boolean := false;
  c_faq_delete_works boolean := false;
  c_logo_anon_active_only boolean := false;
  c_logo_delete_works boolean := false;
  c_testi_consent_required boolean := false;
  c_testi_anon_active_only boolean := false;
  c_testi_delete_works boolean := false;
  c_featured_product_works boolean := false;
  c_mfa_aal1_blocked boolean := false;
  c_audit_log_recorded boolean := false;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'user16@vcom.local', '{}', '{"full_name":"User 16"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'admin16@vcom.local', '{}', '{"full_name":"Admin 16"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_prod_id FROM public.products LIMIT 1;

  -- 1) Non-admin tidak boleh menulis whatsapp_contacts / site_content
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_set_setting('whatsapp_contacts', '[]'::jsonb);
  EXCEPTION WHEN insufficient_privilege THEN
    c_wa_non_admin_blocked := true;
  END;

  -- 2) Admin dengan AAL1 saat admin_mfa_required=true harus ditolak
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_upsert_site_content_block('home_hero', 'id', '{"headline":"Uji AAL1","subheadline":"Harus ditolak oleh MFA"}'::jsonb);
  EXCEPTION WHEN insufficient_privilege THEN
    c_mfa_aal1_blocked := true;
  END;

  -- 3) Admin AAL2: uji validasi whatsapp_contacts
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  BEGIN
    PERFORM public.admin_set_setting('whatsapp_contacts', '[{"id":"x","label":"Bad","number":"123","active":true,"order":1}]'::jsonb);
  EXCEPTION WHEN raise_exception THEN
    c_wa_invalid_rejected := true;
  END;

  PERFORM public.admin_set_setting(
    'whatsapp_contacts',
    '[{"id":"a1","label":"Admin 1","number":"6285694540860","role":"Sewa","active":true,"order":1}]'::jsonb
  );
  c_wa_admin_saved := true;

  -- 4) Whitelist key site_content_blocks
  BEGIN
    PERFORM public.admin_upsert_site_content_block('invalid_key', 'id', '{"headline":"Test"}'::jsonb);
  EXCEPTION WHEN raise_exception THEN
    c_block_whitelist_enforced := true;
  END;

  PERFORM public.admin_upsert_site_content_block(
    'home_hero',
    'id',
    '{"headline":"Sewa Laptop Korporat Teruji","subheadline":"Solusi perangkat IT siap pakai untuk tim Anda."}'::jsonb
  );
  c_block_hero_saved := true;

  -- Banner di luar jendela waktu (sudah berakhir)
  PERFORM public.admin_upsert_site_content_block(
    'announcement_bar',
    'id',
    jsonb_build_object(
      'enabled', true,
      'text', 'Banner kedaluwarsa tidak boleh tampil ke anon',
      'link', '/penawaran',
      'starts_at', (now() - interval '2 days')::text,
      'ends_at', (now() - interval '1 hour')::text
    )
  );

  -- 5) FAQ aktif & nonaktif
  SELECT id INTO v_faq_active_id FROM public.admin_upsert_faq(NULL, 'home', 'id', 'Pertanyaan aktif uji 16?', 'Jawaban aktif uji 16 yang cukup panjang.', 1, true);
  SELECT id INTO v_faq_inactive_id FROM public.admin_upsert_faq(NULL, 'home', 'id', 'Pertanyaan nonaktif uji 16?', 'Jawaban nonaktif uji 16 yang cukup panjang.', 2, false);

  -- 6) Client logo aktif & nonaktif
  SELECT id INTO v_logo_active_id FROM public.admin_upsert_client_logo(NULL, 'PT Uji Aktif', 'logos/aktif.png', 'https://v-com.id', 1, true);
  SELECT id INTO v_logo_inactive_id FROM public.admin_upsert_client_logo(NULL, 'PT Uji Nonaktif', 'logos/nonaktif.png', NULL, 2, false);

  -- 7) Testimoni: wajib consent_confirmed=true agar bisa aktif
  BEGIN
    PERFORM public.admin_upsert_testimonial(NULL, 'id', 'Pelayanan sangat cepat dan profesional untuk perusahaan kami.', 'Budi Uji', 'IT Manager', 'PT Uji', 1, true, false);
  EXCEPTION WHEN raise_exception THEN
    c_testi_consent_required := true;
  END;

  SELECT id INTO v_testi_active_id FROM public.admin_upsert_testimonial(NULL, 'id', 'Pelayanan sangat cepat dan profesional untuk perusahaan kami.', 'Budi Aktif', 'IT Manager', 'PT Uji', 1, true, true);
  SELECT id INTO v_testi_draft_id FROM public.admin_upsert_testimonial(NULL, 'id', 'Draft testimoni belum dipublikasikan ke pelanggan.', 'Sari Draft', 'Procurement', 'PT Draft', 2, false, false);

  -- 8) Produk unggulan
  IF v_prod_id IS NOT NULL THEN
    PERFORM public.admin_set_product_featured(v_prod_id, true, 1);
    c_featured_product_works := true;
  END IF;

  -- 9) Cek RLS sebagai anon: hanya baris aktif & banner dalam jendela waktu
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '{}', true);
  SET LOCAL ROLE anon;

  SELECT count(*) INTO v_cnt FROM public.site_content_blocks WHERE key = 'announcement_bar' AND locale = 'id';
  c_banner_window_rls := (v_cnt = 0);

  SELECT count(*) INTO v_cnt FROM public.faqs WHERE id IN (v_faq_active_id, v_faq_inactive_id);
  c_faq_anon_active_only := (v_cnt = 1);

  SELECT count(*) INTO v_cnt FROM public.client_logos WHERE id IN (v_logo_active_id, v_logo_inactive_id);
  c_logo_anon_active_only := (v_cnt = 1);

  SELECT count(*) INTO v_cnt FROM public.testimonials WHERE id IN (v_testi_active_id, v_testi_draft_id);
  c_testi_anon_active_only := (v_cnt = 1);

  -- 10) Hapus item sebagai admin AAL2 & cek audit log
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  c_faq_delete_works := public.admin_archive_faq(v_faq_inactive_id);
  c_logo_delete_works := public.admin_archive_client_logo(v_logo_inactive_id);
  c_testi_delete_works := public.admin_archive_testimonial(v_testi_draft_id);

  RESET ROLE;
  SELECT count(*) INTO v_audit_cnt
  FROM public.admin_audit_logs
  WHERE actor_id = v_admin
    AND entity_type IN ('app_settings', 'site_content_blocks', 'faqs', 'client_logos', 'testimonials', 'products');
  c_audit_log_recorded := (v_audit_cnt >= 6);

  RAISE NOTICE '16_site_content: wa_non_admin_blocked=%, wa_invalid_rejected=%, wa_admin_saved=%, block_whitelist=%, hero_saved=%, banner_window_rls=%, faq_anon_active=%, faq_delete=%, logo_anon_active=%, logo_delete=%, testi_consent=%, testi_anon_active=%, testi_delete=%, featured_prod=%, mfa_aal1_blocked=%, audit_log=%',
    c_wa_non_admin_blocked, c_wa_invalid_rejected, c_wa_admin_saved, c_block_whitelist_enforced,
    c_block_hero_saved, c_banner_window_rls, c_faq_anon_active_only, c_faq_delete_works,
    c_logo_anon_active_only, c_logo_delete_works, c_testi_consent_required, c_testi_anon_active_only,
    c_testi_delete_works, c_featured_product_works, c_mfa_aal1_blocked, c_audit_log_recorded;

  IF NOT (
    c_wa_non_admin_blocked AND c_wa_invalid_rejected AND c_wa_admin_saved AND c_block_whitelist_enforced
    AND c_block_hero_saved AND c_banner_window_rls AND c_faq_anon_active_only AND c_faq_delete_works
    AND c_logo_anon_active_only AND c_logo_delete_works AND c_testi_consent_required AND c_testi_anon_active_only
    AND c_testi_delete_works AND c_featured_product_works AND c_mfa_aal1_blocked AND c_audit_log_recorded
  ) THEN
    RAISE EXCEPTION 'Tes 16_site_content GAGAL: satu atau lebih asersi bernilai false.';
  END IF;
END;
$$;
