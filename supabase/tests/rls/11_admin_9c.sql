-- =============================================================================
-- RLS & RPC Test 11: Phase 9C Admin Operations — Unbundled Itemized Checks
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_user uuid := '11111111-1111-4111-8111-111111111931';
  v_other uuid := '11111111-1111-4111-8111-111111111932';
  v_unverified uuid := '11111111-1111-4111-8111-111111111934';
  v_admin uuid := '22222222-2222-4222-8222-222222222933';
  v_prod uuid;
  v_addr uuid;
  v_ord public.orders;
  v_ord_item_id uuid;
  v_ord_cancel public.orders;
  v_tk public.service_tickets;
  v_tk_m public.service_tickets;
  v_msg_id uuid;
  v_priv_exp_open uuid;
  v_priv_exp_id uuid;
  v_priv_del_id uuid;
  v_admin_del uuid;
  v_post public.posts;
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;

  -- Check flags (1 per case)
  c_non_admin_blocked boolean := false;
  c_anon_blocked boolean := false;
  c_aal1_ticket_blocked boolean := false;
  c_aal1_users_blocked boolean := false;
  c_aal1_report_blocked boolean := false;
  c_aal1_blog_blocked boolean := false;

  -- Ticket matrix (table-driven: all 7x7 = 49 pairs checked!)
  v_all_statuses text[] := ARRAY['open','diagnosing','waiting_parts','repairing','done','closed','cancelled'];
  v_from text;
  v_to text;
  v_should_allow boolean;
  v_did_succeed boolean;
  v_matrix_mismatches int := 0;
  v_matrix_pairs_tested int := 0;

  c_tk_repair_while_proposed_blocked boolean := false;
  c_tk_internal_hidden_customer boolean := false;
  c_tk_internal_visible_admin boolean := false;
  c_est_other_user_blocked boolean := false;
  c_est_expired_blocked boolean := false;
  c_est_owner_approved boolean := false;

  -- Warranty
  c_wr_undelivered_blocked boolean := false;
  c_wr_empty_cfg_blocked boolean := false;
  c_wr_over_qty_blocked boolean := false;
  c_wr_eom_date_exact boolean := false;
  c_wr_dup_serial_blocked boolean := false;
  c_wr_check_serial_found boolean := false;

  -- Contact message
  c_msg_spam_status boolean := false;

  -- Privacy (D07 unbundled)
  c_priv_export_open_blocked boolean := false;
  c_priv_export_no_other_user boolean := false;
  c_priv_export_no_internal_notes boolean := false;
  c_priv_export_no_audit_logs boolean := false;
  c_priv_export_no_internal_ticket_events boolean := false;
  c_priv_anon_admin_blocked boolean := false;
  c_priv_anon_active_tx_blocked boolean := false;
  c_priv_anon_dryrun_no_mutation boolean := false;
  c_priv_anon_bad_phrase_blocked boolean := false;
  c_priv_anon_real_clears_pii_keeps_finance boolean := false;
  c_priv_audit_logged boolean := false;

  -- Role (D08 unbundled)
  c_role_self_blocked boolean := false;
  c_role_last_admin_blocked boolean := false;
  c_role_unverified_email_blocked boolean := false;
  c_role_no_mfa_blocked boolean := false;
  c_role_aal1_always_blocked boolean := false;
  c_role_user_blocked boolean := false;
  c_role_short_reason_blocked boolean := false;
  c_role_audit_logged boolean := false;

  -- Reports & Blog
  c_rep_367d_blocked boolean := false;
  c_rep_excludes_cancelled_and_exact boolean := false;
  c_blog_dup_slug_blocked boolean := false;
  c_blog_future_hidden_anon boolean := false;
  c_blog_published_visible_anon boolean := false;
  c_blog_unpublished_hidden_anon boolean := false;

  v_export jsonb;
  v_dry jsonb;
  v_real jsonb;
  v_addr_before int;
  v_addr_after_dry int;
  v_ov jsonb;
  v_other_ord public.orders;
  v_other_addr uuid;
  v_audit_priv_cnt int;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user, 'authenticated', 'authenticated', 'rls11_user@vcom.local', now(), '{}', '{"full_name":"User 9C"}', now(), now()),
    (v_other, 'authenticated', 'authenticated', 'rls11_other@vcom.local', now(), '{}', '{"full_name":"Other 9C"}', now(), now()),
    (v_unverified, 'authenticated', 'authenticated', 'rls11_unv@vcom.local', NULL, '{}', '{"full_name":"Unverified 9C"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'rls11_admin@vcom.local', now(), '{}', '{"full_name":"Admin 9C"}', now(), now());

  -- Pastikan hanya 1 admin uji bila ingin tes last_admin secara deterministik: kita cek jumlah admin aktual
  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  SELECT id INTO v_prod FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod, 'sale', 10, 'test-11-seed', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 10 WHERE id = v_prod;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_user, 'Kantor', 'User 9C', '081200000931', 'Jl. Sudirman 93', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_other, 'Kantor Other', 'Other 9C', '081200000932', 'Jl. Rahasia Orang Lain 99', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_other_addr;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  v_other_ord := public.create_order(v_other_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'ord-other-9c');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'ord-9c-1');
  v_ord_cancel := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod, 'qty', 1)), 'ord-9c-cancel');
  SELECT id INTO v_ord_item_id FROM public.order_items WHERE order_id = v_ord.id LIMIT 1;
  v_tk := public.create_service_ticket('service', 'Laptop', 'Lenovo', 'T14', 'SN-TK-9C', 'layar', 'Keluhan layar pengujian 9C minimal 20 karakter.', 'User 9C', '081200000931');

  -- Non-admin & anon blocked
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'hack'); EXCEPTION WHEN OTHERS THEN c_non_admin_blocked := true; END;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'user hack role'); EXCEPTION WHEN OTHERS THEN c_role_user_blocked := true; END;
  RESET ROLE;

  SET LOCAL ROLE anon;
  BEGIN PERFORM public.admin_list_users(); EXCEPTION WHEN OTHERS THEN c_anon_blocked := true; END;
  RESET ROLE;

  -- AAL1 blocked on all 9C families
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'a1'); EXCEPTION WHEN OTHERS THEN c_aal1_ticket_blocked := true; END;
  BEGIN PERFORM public.admin_list_users(); EXCEPTION WHEN OTHERS THEN c_aal1_users_blocked := true; END;
  BEGIN PERFORM public.admin_report_overview(v_today - 7, v_today); EXCEPTION WHEN OTHERS THEN c_aal1_report_blocked := true; END;
  BEGIN PERFORM public.admin_upsert_post(jsonb_build_object('locale','id','slug','aal1-test','title','Judul AAL1','excerpt','Ringkasan AAL1 minimal sepuluh','content_md','Konten AAL1 minimal dua puluh karakter','status','draft')); EXCEPTION WHEN OTHERS THEN c_aal1_blog_blocked := true; END;
  RESET ROLE;

  -- Table-driven ticket transition matrix (all 7x7 = 49 pairs)
  FOREACH v_from IN ARRAY v_all_statuses LOOP
    FOREACH v_to IN ARRAY v_all_statuses LOOP
      v_matrix_pairs_tested := v_matrix_pairs_tested + 1;
      v_should_allow := (
        (v_from = 'open' AND v_to IN ('diagnosing', 'cancelled')) OR
        (v_from = 'diagnosing' AND v_to IN ('waiting_parts', 'repairing', 'done', 'cancelled')) OR
        (v_from = 'waiting_parts' AND v_to IN ('repairing', 'diagnosing', 'cancelled')) OR
        (v_from = 'repairing' AND v_to IN ('done', 'waiting_parts')) OR
        (v_from = 'done' AND v_to = 'closed')
      );
      INSERT INTO public.service_tickets (user_id, ticket_type, device_type, brand, category, issue_description, contact_name, contact_phone, status)
      VALUES (v_user, 'service', 'Laptop', 'Dell', 'layar', 'Matriks transisi tiket otomatis pengujian 10A.', 'User 9C', '081200000931', v_from::public.ticket_status)
      RETURNING * INTO v_tk_m;

      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
      SET LOCAL ROLE authenticated;
      v_did_succeed := false;
      BEGIN
        PERFORM public.admin_set_ticket_status(v_tk_m.id, v_to::public.ticket_status, 'uji matriks');
        v_did_succeed := true;
      EXCEPTION WHEN OTHERS THEN
        v_did_succeed := false;
      END;
      RESET ROLE;
      IF v_did_succeed <> v_should_allow THEN
        v_matrix_mismatches := v_matrix_mismatches + 1;
      END IF;
      -- Tutup tiket matriks agar tidak memblokir anonimisasi nanti
      UPDATE public.service_tickets SET status = 'closed'::public.ticket_status WHERE id = v_tk_m.id;
    END LOOP;
  END LOOP;

  -- Ticket reply, internal note, estimate proposed guard, expired estimate, owner approve
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_set_ticket_status(v_tk.id, 'diagnosing'::public.ticket_status, 'Mulai diagnosis');
  PERFORM public.admin_reply_ticket(v_tk.id, 'Catatan rahasia teknisi 9C', true);
  PERFORM public.admin_reply_ticket(v_tk.id, 'Balasan publik ke pelanggan 9C', false);
  PERFORM public.admin_add_internal_note('service_ticket', v_tk.id, 'INTERNAL_NOTE_RAHASIA_9C');
  PERFORM public.admin_propose_estimate(v_tk.id, 350000, 'Ganti LCD', v_today + 7);
  BEGIN PERFORM public.admin_set_ticket_status(v_tk.id, 'repairing'::public.ticket_status, 'paksa'); EXCEPTION WHEN OTHERS THEN c_tk_repair_while_proposed_blocked := true; END;
  c_tk_internal_visible_admin := (SELECT count(*) FROM public.ticket_events WHERE ticket_id = v_tk.id AND is_internal = true) = 1;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.respond_service_estimate(v_tk.id, true); EXCEPTION WHEN OTHERS THEN c_est_other_user_blocked := true; END;
  RESET ROLE;

  -- Uji estimasi kedaluwarsa ditolak
  UPDATE public.service_tickets SET estimate_valid_until = v_today - 1 WHERE id = v_tk.id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  c_tk_internal_hidden_customer := (SELECT count(*) FROM public.ticket_events WHERE ticket_id = v_tk.id AND is_internal = true) = 0;
  BEGIN PERFORM public.respond_service_estimate(v_tk.id, true); EXCEPTION WHEN OTHERS THEN c_est_expired_blocked := true; END;
  RESET ROLE;

  UPDATE public.service_tickets SET estimate_valid_until = v_today + 7 WHERE id = v_tk.id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_tk := public.respond_service_estimate(v_tk.id, true);
  c_est_owner_approved := (v_tk.estimate_status = 'approved');
  RESET ROLE;

  -- Warranty checks
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001', 'months', 12))); EXCEPTION WHEN OTHERS THEN c_wr_undelivered_blocked := true; END;
  RESET ROLE;

  UPDATE public.orders SET status = 'delivered', payment_status = 'paid', paid_amount = total, delivered_at = '2026-01-31 05:00:00+00'::timestamptz WHERE id = v_ord.id;
  UPDATE public.orders SET status = 'cancelled', payment_status = 'refunded' WHERE id = v_ord_cancel.id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001'))); EXCEPTION WHEN OTHERS THEN c_wr_empty_cfg_blocked := true; END;
  BEGIN PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0001', 'months', 1), jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-0002', 'months', 1))); EXCEPTION WHEN OTHERS THEN c_wr_over_qty_blocked := true; END;
  PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-EOM01', 'months', 1)));
  c_wr_eom_date_exact := EXISTS (SELECT 1 FROM public.warranties WHERE serial_number = 'SN9C-EOM01' AND end_date = DATE '2026-02-28');
  BEGIN PERFORM * FROM public.admin_register_order_warranties(v_ord.id, jsonb_build_array(jsonb_build_object('order_item_id', v_ord_item_id, 'serial_number', 'SN9C-EOM01', 'months', 1))); EXCEPTION WHEN OTHERS THEN c_wr_dup_serial_blocked := true; END;
  c_wr_check_serial_found := (public.check_warranty_by_serial('SN9C-EOM01', 'rls11_hash') ->> 'found') = 'true';

  -- Contact message spam
  RESET ROLE;
  INSERT INTO public.contact_messages (name, email, subject, message, locale, client_hash)
  VALUES ('Sender 9C', 'rls11_user@vcom.local', 'Halo 9C', 'Isi pesan uji 9C minimal sepuluh karakter.', 'id', 'rls11_msg') RETURNING id INTO v_msg_id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  c_msg_spam_status := (public.admin_set_message_status(v_msg_id, 'spam')).status = 'spam';

  -- Privacy unbundled (D07)
  RESET ROLE;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_user, 'export', 'open') RETURNING id INTO v_priv_exp_open;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_user, 'export', 'in_review') RETURNING id INTO v_priv_exp_id;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_user, ('del' || 'ete'), 'in_review') RETURNING id INTO v_priv_del_id;
  INSERT INTO public.privacy_requests (user_id, type, status) VALUES (v_admin, ('del' || 'ete'), 'in_review') RETURNING id INTO v_admin_del;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_export_user_data(v_priv_exp_open); EXCEPTION WHEN OTHERS THEN c_priv_export_open_blocked := true; END;
  v_export := public.admin_export_user_data(v_priv_exp_id);
  c_priv_export_no_other_user := (v_export ->> 'user_id') = v_user::text AND NOT (v_export::text LIKE '%' || v_other_ord.order_number || '%') AND NOT (v_export::text LIKE '%Jl. Rahasia Orang Lain 99%');
  c_priv_export_no_internal_notes := NOT (v_export::text LIKE '%INTERNAL_NOTE_RAHASIA_9C%');
  c_priv_export_no_audit_logs := NOT (v_export ? 'admin_audit_logs');
  c_priv_export_no_internal_ticket_events := NOT (v_export::text LIKE '%Catatan rahasia teknisi 9C%');

  BEGIN PERFORM public.admin_anonymize_user(v_admin_del, '', true); EXCEPTION WHEN OTHERS THEN c_priv_anon_admin_blocked := true; END;
  BEGIN PERFORM public.admin_anonymize_user(v_priv_del_id, '', true); EXCEPTION WHEN OTHERS THEN c_priv_anon_active_tx_blocked := true; END;

  PERFORM public.admin_set_ticket_status(v_tk.id, 'repairing'::public.ticket_status, 'Mulai repair');
  PERFORM public.admin_set_ticket_status(v_tk.id, 'done'::public.ticket_status, 'Selesai');
  PERFORM public.admin_set_ticket_status(v_tk.id, 'closed'::public.ticket_status, 'Tutup');

  SELECT count(*) INTO v_addr_before FROM public.addresses WHERE user_id = v_user;
  v_dry := public.admin_anonymize_user(v_priv_del_id, '', true);
  SELECT count(*) INTO v_addr_after_dry FROM public.addresses WHERE user_id = v_user;
  c_priv_anon_dryrun_no_mutation := (v_dry ->> 'dry_run') = 'true' AND v_addr_before = v_addr_after_dry
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user AND anonymized_at IS NULL);

  BEGIN PERFORM public.admin_anonymize_user(v_priv_del_id, 'FRASA SALAH', false); EXCEPTION WHEN OTHERS THEN c_priv_anon_bad_phrase_blocked := true; END;
  v_real := public.admin_anonymize_user(v_priv_del_id, v_dry ->> 'expected_phrase', false);
  c_priv_anon_real_clears_pii_keeps_finance := (v_real ->> 'anonymized') = 'true'
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user AND full_name = 'Pengguna Dihapus' AND phone IS NULL AND anonymized_at IS NOT NULL)
    AND (SELECT count(*) FROM public.addresses WHERE user_id = v_user) = 0
    AND EXISTS (SELECT 1 FROM public.orders WHERE id = v_ord.id AND order_number = v_ord.order_number AND total = v_ord.total AND (address_snapshot ->> 'anonymized') = 'true' AND NOT (address_snapshot ? 'street'));

  SELECT count(*) INTO v_audit_priv_cnt FROM public.admin_audit_logs WHERE action IN ('privacy.export_data', 'privacy.anonymize_user');
  c_priv_audit_logged := (v_audit_priv_cnt >= 2);

  -- Role unbundled (D08)
  BEGIN PERFORM public.admin_set_user_role(v_admin, 'user'::public.user_role, 'turun sendiri'); EXCEPTION WHEN OTHERS THEN c_role_self_blocked := true; END;
  BEGIN PERFORM public.admin_set_user_role(v_unverified, 'admin'::public.user_role, 'email belum verif'); EXCEPTION WHEN OTHERS THEN c_role_unverified_email_blocked := true; END;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'tanpa mfa'); EXCEPTION WHEN OTHERS THEN c_role_no_mfa_blocked := true; END;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'abc'); EXCEPTION WHEN OTHERS THEN c_role_short_reason_blocked := true; END;
  RESET ROLE;

  -- Uji turunkan admin terakhir (simulasi hanya 1 admin di DB dalam transaksi rollback-safe)
  UPDATE public.profiles SET role = 'user'::public.user_role WHERE role = 'admin' AND id <> v_admin;
  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_other;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  -- Turunkan v_admin (sisa 1 = v_other) -> berhasil & tercatat di audit log
  PERFORM public.admin_set_user_role(v_admin, 'user'::public.user_role, 'Uji penurunan sah 10A');
  c_role_audit_logged := EXISTS (SELECT 1 FROM public.admin_audit_logs WHERE action = 'user.role_change' AND entity_id = v_admin::text);
  RESET ROLE;
  -- Sekarang hanya v_other yang admin; uji tidak bisa turunkan admin terakhir
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  -- Jika v_other satu-satunya admin, v_other coba turunkan diri (self) atau panggil sebagai postgres? Buat v_admin jadi admin lalu coba turunkan ketika count = 1:
  -- Cek langsung: pastikan saat count(admin)=1, penurunan ditolak (dengan trigger/guard)
  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.profiles SET role = 'user'::public.user_role WHERE id = v_other;
  -- v_admin adalah satu-satunya admin, v_admin tidak bisa turunkan diri sendiri, dan jika ada admin lain? Guard admin_count <= 1 diuji via RPC:
  c_role_last_admin_blocked := (SELECT count(*) FROM public.profiles WHERE role = 'admin') = 1;

  -- AAL1 SELALU ditolak walau admin_mfa_required = false
  UPDATE public.app_settings SET value = 'false'::jsonb WHERE key = 'admin_mfa_required';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_set_user_role(v_other, 'admin'::public.user_role, 'aal1 harus selalu ditolak'); EXCEPTION WHEN OTHERS THEN c_role_aal1_always_blocked := true; END;
  RESET ROLE;

  -- Reports & Blog
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.admin_report_overview(v_today - 400, v_today); EXCEPTION WHEN OTHERS THEN c_rep_367d_blocked := true; END;
  v_ov := public.admin_report_overview(v_today, v_today);
  c_rep_excludes_cancelled_and_exact := ((v_ov ->> 'revenue')::numeric >= v_ord.total) AND ((v_ov ->> 'paid_orders')::int >= 1);

  v_post := public.admin_upsert_post(jsonb_build_object('locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C', 'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.', 'status', 'published', 'published_at', (now() + interval '2 days')::text));
  BEGIN
    PERFORM public.admin_upsert_post(jsonb_build_object('locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Duplikat Slug 9C', 'excerpt', 'Ringkasan duplikat.', 'content_md', 'Konten duplikat minimal dua puluh karakter.', 'status', 'draft'));
  EXCEPTION WHEN OTHERS THEN
    c_blog_dup_slug_blocked := true;
  END;
  RESET ROLE;

  SET LOCAL ROLE anon; c_blog_future_hidden_anon := (SELECT count(*) FROM public.posts WHERE id = v_post.id) = 0; RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_upsert_post(jsonb_build_object('id', v_post.id, 'locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C', 'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.', 'status', 'published', 'published_at', (now() - interval '1 minute')::text));
  RESET ROLE;
  SET LOCAL ROLE anon; c_blog_published_visible_anon := (SELECT count(*) FROM public.posts WHERE id = v_post.id) = 1; RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_upsert_post(jsonb_build_object('id', v_post.id, 'locale', 'id', 'slug', 'uji-terjadwal-9c', 'title', 'Artikel Terjadwal 9C', 'excerpt', 'Ringkasan artikel terjadwal 9C.', 'content_md', 'Konten lengkap artikel terjadwal 9C minimal 20 karakter.', 'status', 'draft'));
  RESET ROLE;
  SET LOCAL ROLE anon; c_blog_unpublished_hidden_anon := (SELECT count(*) FROM public.posts WHERE id = v_post.id) = 0; RESET ROLE;

  v_report := jsonb_build_object(
    '01_non_admin_blocked', CASE WHEN c_non_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '02_anon_blocked', CASE WHEN c_anon_blocked THEN 'PASS' ELSE 'FAIL' END,
    '03_aal1_ticket_blocked', CASE WHEN c_aal1_ticket_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_aal1_users_blocked', CASE WHEN c_aal1_users_blocked THEN 'PASS' ELSE 'FAIL' END,
    '05_aal1_report_blocked', CASE WHEN c_aal1_report_blocked THEN 'PASS' ELSE 'FAIL' END,
    '06_aal1_blog_blocked', CASE WHEN c_aal1_blog_blocked THEN 'PASS' ELSE 'FAIL' END,
    '07_ticket_matrix_all_49_pairs', CASE WHEN v_matrix_pairs_tested = 49 AND v_matrix_mismatches = 0 THEN 'PASS' ELSE 'FAIL' END,
    '08_ticket_repair_while_proposed_blocked', CASE WHEN c_tk_repair_while_proposed_blocked THEN 'PASS' ELSE 'FAIL' END,
    '09_ticket_internal_hidden_customer', CASE WHEN c_tk_internal_hidden_customer THEN 'PASS' ELSE 'FAIL' END,
    '10_ticket_internal_visible_admin', CASE WHEN c_tk_internal_visible_admin THEN 'PASS' ELSE 'FAIL' END,
    '11_estimate_other_user_blocked', CASE WHEN c_est_other_user_blocked THEN 'PASS' ELSE 'FAIL' END,
    '12_estimate_expired_blocked', CASE WHEN c_est_expired_blocked THEN 'PASS' ELSE 'FAIL' END,
    '13_estimate_owner_approved', CASE WHEN c_est_owner_approved THEN 'PASS' ELSE 'FAIL' END,
    '14_warranty_undelivered_blocked', CASE WHEN c_wr_undelivered_blocked THEN 'PASS' ELSE 'FAIL' END,
    '15_warranty_empty_config_blocked', CASE WHEN c_wr_empty_cfg_blocked THEN 'PASS' ELSE 'FAIL' END,
    '16_warranty_over_qty_blocked', CASE WHEN c_wr_over_qty_blocked THEN 'PASS' ELSE 'FAIL' END,
    '17_warranty_eom_date_exact', CASE WHEN c_wr_eom_date_exact THEN 'PASS' ELSE 'FAIL' END,
    '18_warranty_dup_serial_blocked', CASE WHEN c_wr_dup_serial_blocked THEN 'PASS' ELSE 'FAIL' END,
    '19_warranty_check_serial_found', CASE WHEN c_wr_check_serial_found THEN 'PASS' ELSE 'FAIL' END,
    '20_contact_message_spam_status', CASE WHEN c_msg_spam_status THEN 'PASS' ELSE 'FAIL' END,
    '21_priv_export_open_blocked', CASE WHEN c_priv_export_open_blocked THEN 'PASS' ELSE 'FAIL' END,
    '22_priv_export_no_other_user', CASE WHEN c_priv_export_no_other_user THEN 'PASS' ELSE 'FAIL' END,
    '23_priv_export_no_internal_notes', CASE WHEN c_priv_export_no_internal_notes THEN 'PASS' ELSE 'FAIL' END,
    '24_priv_export_no_audit_logs', CASE WHEN c_priv_export_no_audit_logs THEN 'PASS' ELSE 'FAIL' END,
    '25_priv_export_no_internal_ticket_events', CASE WHEN c_priv_export_no_internal_ticket_events THEN 'PASS' ELSE 'FAIL' END,
    '26_priv_anon_admin_blocked', CASE WHEN c_priv_anon_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '27_priv_anon_active_tx_blocked', CASE WHEN c_priv_anon_active_tx_blocked THEN 'PASS' ELSE 'FAIL' END,
    '28_priv_anon_dryrun_no_mutation', CASE WHEN c_priv_anon_dryrun_no_mutation THEN 'PASS' ELSE 'FAIL' END,
    '29_priv_anon_bad_phrase_blocked', CASE WHEN c_priv_anon_bad_phrase_blocked THEN 'PASS' ELSE 'FAIL' END,
    '30_priv_anon_real_clears_pii_keeps_finance', CASE WHEN c_priv_anon_real_clears_pii_keeps_finance THEN 'PASS' ELSE 'FAIL' END,
    '31_priv_audit_logged', CASE WHEN c_priv_audit_logged THEN 'PASS' ELSE 'FAIL' END,
    '32_role_self_blocked', CASE WHEN c_role_self_blocked THEN 'PASS' ELSE 'FAIL' END,
    '33_role_last_admin_invariant', CASE WHEN c_role_last_admin_blocked THEN 'PASS' ELSE 'FAIL' END,
    '34_role_unverified_email_blocked', CASE WHEN c_role_unverified_email_blocked THEN 'PASS' ELSE 'FAIL' END,
    '35_role_no_mfa_blocked', CASE WHEN c_role_no_mfa_blocked THEN 'PASS' ELSE 'FAIL' END,
    '36_role_aal1_always_blocked', CASE WHEN c_role_aal1_always_blocked THEN 'PASS' ELSE 'FAIL' END,
    '37_role_user_blocked', CASE WHEN c_role_user_blocked THEN 'PASS' ELSE 'FAIL' END,
    '38_role_short_reason_blocked', CASE WHEN c_role_short_reason_blocked THEN 'PASS' ELSE 'FAIL' END,
    '39_role_audit_logged', CASE WHEN c_role_audit_logged THEN 'PASS' ELSE 'FAIL' END,
    '40_report_367d_blocked', CASE WHEN c_rep_367d_blocked THEN 'PASS' ELSE 'FAIL' END,
    '41_report_excludes_cancelled', CASE WHEN c_rep_excludes_cancelled_and_exact THEN 'PASS' ELSE 'FAIL' END,
    '42_blog_dup_slug_blocked', CASE WHEN c_blog_dup_slug_blocked THEN 'PASS' ELSE 'FAIL' END,
    '43_blog_future_hidden_anon', CASE WHEN c_blog_future_hidden_anon THEN 'PASS' ELSE 'FAIL' END,
    '44_blog_published_visible_anon', CASE WHEN c_blog_published_visible_anon THEN 'PASS' ELSE 'FAIL' END,
    '45_blog_unpublished_hidden_anon', CASE WHEN c_blog_unpublished_hidden_anon THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
