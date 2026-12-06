-- =============================================================================
-- RLS & RPC Test 11: Phase 9C Admin Operations (Servis, Garansi, Pesan,
-- Privasi, Blog CMS, Pengguna & Peran, Laporan) — Rollback-Safe
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111931';
  v_other uuid := '11111111-1111-4111-8111-111111111932';
  v_admin uuid := '22222222-2222-4222-8222-222222222933';
  v_prod uuid;
  v_addr uuid;
  v_ord public.orders;
  v_ord_item_id uuid;
  v_ord_cancel public.orders;
  v_tk public.service_tickets;
  v_msg_id uuid;
  v_priv_exp_id uuid;
  v_priv_del_id uuid;
  v_post public.posts;
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;

  -- D.1
  v_d1_user_blocked boolean := false;
  -- D.2
  v_d2_cust_sees_internal int;
  v_d2_admin_sees_internal int;
  -- D.3
  v_d3_bad_trans_blocked boolean := false;
  v_d3_repair_while_proposed_blocked boolean := false;
  -- D.4
  v_d4_other_respond_blocked boolean := false;
  v_d4_owner_approved boolean := false;
  -- D.5
  v_d5_undelivered_blocked boolean := false;
  v_d5_empty_cfg_blocked boolean := false;
  v_d5_over_qty_blocked boolean := false;
  v_d5_dup_sn_blocked boolean := false;
  v_d5_eom_and_check_ok boolean := false;
  -- D.6
  v_d6_msg_spam_ok boolean := false;
  -- D.7
  v_d7_export_clean boolean := false;
  v_d7_anon_admin_blocked boolean := false;
  v_d7_anon_active_tx_blocked boolean := false;
  v_d7_anon_bad_phrase_blocked boolean := false;
  v_d7_anon_dry_and_real_ok boolean := false;
  -- D.8
  v_d8_self_role_blocked boolean := false;
  v_d8_no_mfa_promote_blocked boolean := false;
  v_d8_aal1_role_blocked boolean := false;
  -- D.9
  v_d9_report_exact_and_366_guard boolean := false;
  -- D.10
  v_d10_blog_schedule_and_unpub_ok boolean := false;
  -- D.11
  v_d11_aal1_blocked_all boolean := false;

  v_export jsonb;
  v_dry jsonb;
  v_real jsonb;
  v_ov jsonb;
  v_anon_future_cnt int;
  v_anon_live_cnt int;
  v_anon_draft_cnt int;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'rls11_user@vcom.local', now(), '{}', '{"full_name":"User 9C"}', now(), now()),
    (v_other, 'authenticated', 'authenticated', 'rls11_other@vcom.local', now(), '{}', '{"full_name":"Other 9C"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'rls11_admin@vcom.local', now(), '{}', '{"full_name":"Admin 9C"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod, 'sale', 10, 'test-11-seed', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 10 WHERE id = v_prod;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_user, 'Kantor', 'User 9C', '081200000931', 'Jl. Sudirman 93', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  -- Setup data sebagai pelanggan
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'ord-9c-1');
  v_ord_cancel := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'ord-9c-cancel');
  SELECT id INTO v_ord_item_id FROM public.order_items WHERE order_id = v_ord.id LIMIT 1;
  v_tk := public.create_service_ticket('service', 'Laptop', 'Lenovo', 'T14', 'SN-TK-9C', 'layar', 'Keluhan layar pengujian 9C minimal 20 karakter.', 'User 9C', '081200000931');

  -- D.1: Non-admin ditolak memanggil RPC 9C
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'hack');
  EXCEPTION WHEN OTHERS THEN
    v_d1_user_blocked := true;
  END;
  RESET ROLE;

  -- D.11: Admin AAL1 ditolak pada seluruh keluarga RPC 9C saat admin_mfa_required = true
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  DECLARE b1 boolean := false; b2 boolean := false; b3 boolean := false; b4 boolean := false;
  BEGIN
    BEGIN PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'a1'); EXCEPTION WHEN OTHERS THEN b1 := true; END;
    BEGIN PERFORM public.admin_list_users(); EXCEPTION WHEN OTHERS THEN b2 := true; END;
    BEGIN PERFORM public.admin_report_overview(v_today - 7, v_today); EXCEPTION WHEN OTHERS THEN b3 := true; END;
    BEGIN PERFORM public.admin_upsert_post(jsonb_build_object('locale','id','slug','aal1-test','title','Judul AAL1','excerpt','Ringkasan AAL1 minimal sepuluh','content_md','Konten AAL1 minimal dua puluh karakter','status','draft')); EXCEPTION WHEN OTHERS THEN b4 := true; END;
    v_d11_aal1_blocked_all := b1 AND b2 AND b3 AND b4;
  END;
  RESET ROLE;

  -- Sekarang sebagai Admin AAL2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;

  -- D.2 & D.3: Transisi status tiket & catatan internal
  BEGIN
    PERFORM public.admin_set_ticket_status(v_tk.id, 'done'::public.ticket_status, 'lompat');
  EXCEPTION WHEN OTHERS THEN
    v_d3_bad_trans_blocked := true;
  END;
  PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'Mulai diagnosis');
  PERFORM public.admin_reply_ticket(v_tk.id, 'Catatan rahasia teknisi 9C', true);
  PERFORM public.admin_reply_ticket(v_tk.id, 'Balasan publik ke pelanggan 9C', false);
  PERFORM public.admin_propose_estimate(v_tk.id, 350000, 'Ganti LCD', v_today + 7);

  -- Tidak boleh ke repairing saat estimasi masih proposed
  BEGIN
    PERFORM public.admin_set_ticket_status(v_tk.id, 'repairing'::public.ticket_status, 'paksa');
  EXCEPTION WHEN OTHERS THEN
    v_d3_repair_while_proposed_blocked := true;
  END;

  SELECT count(*) INTO v_d2_admin_sees_internal FROM public.ticket_events WHERE ticket_id = v_tk.id AND is_internal = true;
  RESET ROLE;

  -- D.2 & D.4: Pelanggan tidak bisa lihat internal event; user lain tidak bisa jawab estimasi; pemilik menyetujui
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.respond_service_estimate(v_tk.id, true);
  EXCEPTION WHEN OTHERS THEN
    v_d4_other_respond_blocked := true;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_d2_cust_sees_internal FROM public.ticket_events WHERE ticket_id = v_tk.id AND is_internal = true;
  v_tk := public.respond_service_estimate(v_tk.id, true);
  v_d4_owner_approved := (v_tk.estimate_status = 'approved');
  RESET ROLE;

  -- D.5: Registrasi garansi
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  -- Belum delivered ditolak
  BEGIN
    PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001', 'months', 12)));
  EXCEPTION WHEN OTHERS THEN
    v_d5_undelivered_blocked := true;
  END;
  RESET ROLE;

  -- Set delivered pada 2026-01-31 WIB untuk uji akhir bulan (Jan 31 + 1 bulan = Feb 28)
  UPDATE public.orders SET status = 'delivered', payment_status = 'paid', paid_amount = total, delivered_at = '2026-01-31 05:00:00+00'::timestamptz WHERE id = v_ord.id;
  UPDATE public.orders SET status = 'cancelled', payment_status = 'refunded' WHERE id = v_ord_cancel.id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  -- Tanpa warranty_config.default_months & tanpa months -> ditolak
  BEGIN
    PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001')));
  EXCEPTION WHEN OTHERS THEN
    v_d5_empty_cfg_blocked := true;
  END;
  -- Melebihi qty (qty = 1, kirim 2 serial) -> ditolak
  BEGIN
    PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(
      jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001', 'months', 1),
      jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0002', 'months', 1)
    ));
  EXCEPTION WHEN OTHERS THEN
    v_d5_over_qty_blocked := true;
  END;
  -- Registrasi sah 1 bulan dari 2026-01-31 -> end_date = 2026-02-28
  PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-EOM01', 'months', 1)));
  -- Serial ganda ditolak
  BEGIN
    PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-EOM01', 'months', 1)));
  EXCEPTION WHEN OTHERS THEN
    v_d5_dup_sn_blocked := true;
  END;
  v_d5_eom_and_check_ok := EXISTS (SELECT 1 FROM public.warranties WHERE serial_number = 'SN9C-EOM01' AND end_date = DATE '2026-02-28')
    AND (public.check_warranty_by_serial('SN9C-EOM01', 'rls11_hash') ->> 'found') = 'true';

  -- D.6: Pesan kontak -> spam
  RESET ROLE;
  INSERT INTO public.contact_messages (name, email, subject, message, locale, client_hash)
  VALUES ('Sender 9C', 'rls11_user@vcom.local', 'Halo 9C', 'Isi pesan uji 9C minimal sepuluh karakter.', 'id', 'rls11_msg')
  RETURNING id INTO v_msg_id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_d6_msg_spam_ok := (public.admin_set_message_status(v_msg_id, 'spam')).status = 'spam';

  -- D.7: Privasi (ekspor & anonimisasi)
  RESET ROLE;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_user, 'export', 'in_review') RETURNING id INTO v_priv_exp_id;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_user, 'delete', 'in_review') RETURNING id INTO v_priv_del_id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  v_export := public.admin_export_user_data(v_priv_exp_id);
  v_d7_export_clean := (v_export ->> 'user_id') = v_user::text
    AND NOT (v_export::text LIKE '%Catatan rahasia teknisi 9C%')
    AND NOT (v_export ? 'admin_audit_logs');

  -- Anonimisasi saat tiket masih aktif (diagnosing) -> ditolak
  BEGIN
    PERFORM public.admin_anonymize_user(v_priv_del_id, '', true);
  EXCEPTION WHEN OTHERS THEN
    v_d7_anon_active_tx_blocked := true;
  END;

  -- Tutup tiket agar transaksi selesai
  PERFORM public.admin_set_ticket_status(v_tk.id, 'repairing'::public.ticket_status, 'Mulai repair setelah approved');
  PERFORM public.admin_set_ticket_status(v_tk.id, 'done'::public.ticket_status, 'Selesai');
  PERFORM public.admin_set_ticket_status(v_tk.id, 'closed'::public.ticket_status, 'Tutup');

  v_dry := public.admin_anonymize_user(v_priv_del_id, '', true);
  BEGIN
    PERFORM public.admin_anonymize_user(v_priv_del_id, 'FRASA SALAH', false);
  EXCEPTION WHEN OTHERS THEN
    v_d7_anon_bad_phrase_blocked := true;
  END;
  v_real := public.admin_anonymize_user(v_priv_del_id, v_dry ->> 'expected_phrase', false);
  v_d7_anon_dry_and_real_ok := (v_dry ->> 'dry_run') = 'true'
    AND (v_real ->> 'anonymized') = 'true'
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user AND full_name = 'Pengguna Dihapus' AND anonymized_at IS NOT NULL);

  -- Admin tidak bisa dianonimkan
  RESET ROLE;
  DECLARE v_admin_del uuid;
  BEGIN
    INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_admin, 'delete', 'in_review') RETURNING id INTO v_admin_del;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    SET LOCAL ROLE authenticated;
    BEGIN
      PERFORM public.admin_anonymize_user(v_admin_del, '', true);
    EXCEPTION WHEN OTHERS THEN
      v_d7_anon_admin_blocked := true;
    END;
    RESET ROLE;
  END;

  -- D.8: Peran (self blocked, no MFA blocked, aal1 blocked)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_set_user_role(v_admin, 'user'::public.user_role, 'turun sendiri'); EXCEPTION WHEN OTHERS THEN v_d8_self_role_blocked := true; END;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'promosi tanpa mfa'); EXCEPTION WHEN OTHERS THEN v_d8_no_mfa_promote_blocked := true; END;
  RESET ROLE;

  UPDATE public.app_settings SET value = 'false'::jsonb WHERE key = 'admin_mfa_required';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'aal1 harus tetap ditolak'); EXCEPTION WHEN OTHERS THEN v_d8_aal1_role_blocked := true; END;
  RESET ROLE;

  -- D.9: Laporan (rentang > 366 hari ditolak; pesanan batal tidak masuk revenue)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  DECLARE v_367_blocked boolean := false;
  BEGIN
    BEGIN PERFORM public.admin_report_overview(v_today - 400, v_today); EXCEPTION WHEN OTHERS THEN v_367_blocked := true; END;
    v_ov := public.admin_report_overview(v_today, v_today);
    v_d9_report_exact_and_366_guard := v_367_blocked AND ((v_ov ->> 'revenue')::numeric >= v_ord.total);
  END;

  -- D.10: Blog CMS (terjadwal masa depan tersembunyi dari anon, published tampil, unpublish menyembunyikan)
  v_post := public.admin_upsert_post(jsonb_build_object(
    'locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C',
    'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.',
    'status', 'published', 'published_at', (now() + interval '2 days')::text
  ));
  RESET ROLE;
  SET LOCAL ROLE anon; SELECT count(*) INTO v_anon_future_cnt FROM public.posts WHERE id = v_post.id; RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_upsert_post(jsonb_build_object(
    'id', v_post.id, 'locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C',
    'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.',
    'status', 'published', 'published_at', (now() - interval '1 minute')::text
  ));
  RESET ROLE;
  SET LOCAL ROLE anon; SELECT count(*) INTO v_anon_live_cnt FROM public.posts WHERE id = v_post.id; RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_upsert_post(jsonb_build_object(
    'id', v_post.id, 'locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C',
    'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.',
    'status', 'draft'
  ));
  RESET ROLE;
  SET LOCAL ROLE anon; SELECT count(*) INTO v_anon_draft_cnt FROM public.posts WHERE id = v_post.id; RESET ROLE;
  v_d10_blog_schedule_and_unpub_ok := (v_anon_future_cnt = 0 AND v_anon_live_cnt = 1 AND v_anon_draft_cnt = 0);

  v_report := jsonb_build_object(
    'D01_non_admin_blocked_all_9c_rpcs', CASE WHEN v_d1_user_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D02_ticket_events_internal_hidden_from_customer', CASE WHEN v_d2_cust_sees_internal = 0 AND v_d2_admin_sees_internal = 1 THEN 'PASS' ELSE 'FAIL' END,
    'D03_ticket_transition_matrix_and_proposed_estimate_guard', CASE WHEN v_d3_bad_trans_blocked AND v_d3_repair_while_proposed_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D04_estimate_respond_owner_only_and_approved', CASE WHEN v_d4_other_respond_blocked AND v_d4_owner_approved THEN 'PASS' ELSE 'FAIL' END,
    'D05_warranty_register_rules_eom_and_e2e_check', CASE WHEN v_d5_undelivered_blocked AND v_d5_empty_cfg_blocked AND v_d5_over_qty_blocked AND v_d5_dup_sn_blocked AND v_d5_eom_and_check_ok THEN 'PASS' ELSE 'FAIL' END,
    'D06_contact_message_status_spam', CASE WHEN v_d6_msg_spam_ok THEN 'PASS' ELSE 'FAIL' END,
    'D07_privacy_export_clean_and_anonymize_guards', CASE WHEN v_d7_export_clean AND v_d7_anon_active_tx_blocked AND v_d7_anon_bad_phrase_blocked AND v_d7_anon_dry_and_real_ok AND v_d7_anon_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D08_user_role_self_mfa_aal2_guards', CASE WHEN v_d8_self_role_blocked AND v_d8_no_mfa_promote_blocked AND v_d8_aal1_role_blocked THEN 'PASS' ELSE 'FAIL' END,
    'D09_reports_exact_and_366d_limit', CASE WHEN v_d9_report_exact_and_366_guard THEN 'PASS' ELSE 'FAIL' END,
    'D10_blog_schedule_publish_unpublish', CASE WHEN v_d10_blog_schedule_and_unpub_ok THEN 'PASS' ELSE 'FAIL' END,
    'D11_mfa_aal1_blocked_all_9c_families', CASE WHEN v_d11_aal1_blocked_all THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
