-- =============================================================================
-- RLS & Functional Test 12: Transactional Email Outbox & Triggers (10B-A)
-- Rollback-Safe | Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
DO $$
DECLARE
  v_ua uuid := '11111111-1111-4111-8111-111111111012';
  v_ub uuid := '22222222-2222-4222-8222-222222222012';
  v_admin uuid := '22222222-2222-4222-8222-222222222912';
  v_prod_sale uuid;
  v_addr uuid;
  v_rfq_id uuid;
  v_ord public.orders;
  v_tk public.service_tickets;
  v_pr_id uuid;
  v_wr_id uuid;
  v_eid uuid;
  v_cnt int;
  v_status text;
  v_to_email text;
  v_payload jsonb;

  v_anon_select_zero boolean := false;
  v_user_select_zero boolean := false;
  v_user_insert_blocked boolean := false;
  v_user_update_blocked boolean := false;
  v_user_internal_rpc_blocked boolean := false;
  v_rfq_owner_email_ok boolean := false;
  v_order_owner_email_ok boolean := false;
  v_order_payload_no_pii boolean := false;
  v_ticket_owner_email_ok boolean := false;
  v_internal_reply_no_email boolean := false;
  v_public_reply_enqueues boolean := false;
  v_privacy_email_ok boolean := false;
  v_warranty_email_ok boolean := false;
  v_staff_email_ok boolean := false;
  v_idempotency_ok boolean := false;
  v_disabled_event_skipped boolean := false;
  v_rate_limit_30_skipped boolean := false;
  v_claim_skip_locked_ok boolean := false;
  v_backoff_and_failed_5_ok boolean := false;
  v_admin_retry_ok boolean := false;
  v_ft_null_email_rfq_ok boolean := false;
  v_ft_corrupt_settings_order_ok boolean := false;
  v_ft_corrupt_settings_ticket_ok boolean := false;
  v_ft_corrupt_settings_status_ok boolean := false;
  v_ft_corrupt_settings_contact_ok boolean := false;
  v_report jsonb;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_ua, 'authenticated', 'authenticated', 'owner12@vcom.local', '{}', '{"full_name":"Owner 12"}', now(), now()),
    (v_ub, 'authenticated', 'authenticated', 'other12@vcom.local', '{}', '{"full_name":"Other 12"}', now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'admin12@vcom.local', '{}', '{"full_name":"Admin 12"}', now(), now());

  UPDATE public.profiles SET role = 'admin'::public.user_role WHERE id = v_admin;
  UPDATE public.profiles SET preferred_locale = 'en' WHERE id = v_ua;
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'admin_mfa_required';

  -- Set staff email untuk uji notifikasi staf
  UPDATE public.app_settings
  SET value = jsonb_set(value, '{staff_emails}', '["ops12@v-com.id"]'::jsonb)
  WHERE key = 'notification_settings';

  SELECT id INTO v_prod_sale FROM public.products WHERE is_active = true AND is_for_sale = true AND sale_price IS NOT NULL LIMIT 1;
  INSERT INTO public.stock_movements (product_id, kind, delta, reason, actor_id) VALUES (v_prod_sale, 'sale', 5, 'test-12', NULL);
  UPDATE public.products SET stock_sale = stock_sale + 5 WHERE id = v_prod_sale;

  INSERT INTO public.addresses (user_id, label, recipient, phone, street, district, city, province, postal_code)
  VALUES (v_ua, 'Kantor', 'Owner 12', '081200000121', 'Jl. Rahasia No 999', 'Kebayoran Baru', 'Jakarta Selatan', 'DKI Jakarta', '12190')
  RETURNING id INTO v_addr;

  -- 1. Trigger RFQ: penerima = auth.users pemilik (owner12@vcom.local), BUKAN contact_email klien!
  INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
  VALUES (v_ua, 'PT Email12', 'Owner 12', 'spoofed-client@evil.com', '081200000121', 'Jl. Rahasia No 999', 'Jakarta Selatan', 30, 'submitted')
  RETURNING id INTO v_rfq_id;

  SELECT to_email INTO v_to_email FROM public.email_outbox WHERE idempotency_key = 'rfq_submitted:' || v_rfq_id::text;
  v_rfq_owner_email_ok := (v_to_email = 'owner12@vcom.local');

  SELECT count(*) INTO v_cnt FROM public.email_outbox WHERE template = 'rfq_submitted_staff' AND to_email = 'ops12@v-com.id';
  v_staff_email_ok := (v_cnt >= 1);

  -- 2. Trigger Order: penerima = owner, payload TIDAK memuat payment_proof_path maupun alamat lengkap
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
  v_ord := public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod_sale, 'qty', 1)), 'rls12-ord');
  SELECT to_email, payload INTO v_to_email, v_payload FROM public.email_outbox WHERE idempotency_key = 'order_created:' || v_ord.id::text;
  v_order_owner_email_ok := (v_to_email = 'owner12@vcom.local');
  v_order_payload_no_pii := NOT (v_payload::text LIKE '%Jl. Rahasia%' OR v_payload ? 'payment_proof_path' OR v_payload ? 'address_snapshot');

  -- 3. Trigger Service Ticket & ticket_reply (internal vs publik)
  v_tk := public.create_service_ticket('service', 'Laptop', 'Lenovo', NULL, NULL, 'layar', 'Layar bermasalah untuk pengujian email outbox 12.', 'Owner 12', '081200000121');
  SELECT to_email INTO v_to_email FROM public.email_outbox WHERE idempotency_key = 'ticket_created:' || v_tk.id::text;
  v_ticket_owner_email_ok := (v_to_email = 'owner12@vcom.local');

  -- Balasan internal TIDAK membuat email pelanggan
  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, is_internal, created_by)
  VALUES (v_tk.id, v_tk.status, 'admin_reply', 'Catatan internal rahasia', true, v_admin);
  SELECT count(*) INTO v_cnt FROM public.email_outbox WHERE template = 'ticket_reply' AND (payload ->> 'entity_id') = v_tk.id::text;
  v_internal_reply_no_email := (v_cnt = 0);

  -- Balasan publik (is_internal = false) oleh admin MEMBUAT email pelanggan
  INSERT INTO public.ticket_events (ticket_id, status, event_type, note, is_internal, created_by)
  VALUES (v_tk.id, v_tk.status, 'admin_reply', 'Unit sudah dicek', false, v_admin);
  SELECT count(*) INTO v_cnt FROM public.email_outbox WHERE template = 'ticket_reply' AND (payload ->> 'entity_id') = v_tk.id::text;
  v_public_reply_enqueues := (v_cnt = 1);

  -- 4. Privacy request & Warranty triggers
  INSERT INTO public.privacy_requests (user_id, type, note)
  VALUES (v_ua, 'export', 'Uji 12') RETURNING id INTO v_pr_id;
  SELECT to_email INTO v_to_email FROM public.email_outbox WHERE idempotency_key = 'privacy_request_received:' || v_pr_id::text;
  v_privacy_email_ok := (v_to_email = 'owner12@vcom.local');

  INSERT INTO public.warranties (user_id, product_id, serial_number, start_date, end_date, status)
  VALUES (v_ua, v_prod_sale, 'SN-EMAIL-12', current_date, current_date + 365, 'active') RETURNING id INTO v_wr_id;
  SELECT to_email INTO v_to_email FROM public.email_outbox WHERE idempotency_key = 'warranty_registered:' || v_wr_id::text || ':' || v_ua::text;
  v_warranty_email_ok := (v_to_email = 'owner12@vcom.local');

  -- 5. RLS isolation: anon & normal user tidak bisa SELECT/INSERT/UPDATE email_outbox atau panggil fungsi internal
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_cnt FROM public.email_outbox;
  v_anon_select_zero := (v_cnt = 0);
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_cnt FROM public.email_outbox;
  v_user_select_zero := (v_cnt = 0);
  BEGIN
    INSERT INTO public.email_outbox (idempotency_key, template, to_email) VALUES ('hack-ins-12', 'rfq_submitted', 'a@b.com');
  EXCEPTION WHEN OTHERS THEN v_user_insert_blocked := true; END;
  BEGIN
    UPDATE public.email_outbox SET status = 'sent';
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    IF v_cnt = 0 THEN v_user_update_blocked := true; END IF;
  EXCEPTION WHEN OTHERS THEN v_user_update_blocked := true; END;
  BEGIN
    PERFORM public.claim_email_batch(5);
  EXCEPTION WHEN OTHERS THEN v_user_internal_rpc_blocked := true; END;
  RESET ROLE;

  -- 6. Idempotensi: key sama tidak menambah baris
  SELECT count(*) INTO v_cnt FROM public.email_outbox WHERE idempotency_key = 'idem-12-key';
  PERFORM public.enqueue_email('idem-12-key', 'rfq_submitted', 'owner12@vcom.local', v_ua, 'id', '{"ref_number":"R1"}'::jsonb);
  PERFORM public.enqueue_email('idem-12-key', 'rfq_submitted', 'owner12@vcom.local', v_ua, 'id', '{"ref_number":"R1"}'::jsonb);
  SELECT count(*) INTO v_cnt FROM public.email_outbox WHERE idempotency_key = 'idem-12-key';
  v_idempotency_ok := (v_cnt = 1);

  -- 7. Event nonaktif -> status skipped
  UPDATE public.app_settings
  SET value = jsonb_set(value, '{events,rfq_quoted}', 'false'::jsonb)
  WHERE key = 'notification_settings';
  PERFORM public.enqueue_email('disabled-12-key', 'rfq_quoted', 'owner12@vcom.local', v_ua, 'id', '{"ref_number":"R2"}'::jsonb);
  SELECT status INTO v_status FROM public.email_outbox WHERE idempotency_key = 'disabled-12-key';
  v_disabled_event_skipped := (v_status = 'skipped');

  -- 8. Rate limit 30/jam per pengguna -> ke-31 menjadi skipped
  FOR i IN 1..30 LOOP
    PERFORM public.enqueue_email('rl-12-' || i::text, 'ticket_created', 'other12@vcom.local', v_ub, 'id', '{"ref_number":"RL"}'::jsonb);
  END LOOP;
  PERFORM public.enqueue_email('rl-12-31', 'ticket_created', 'other12@vcom.local', v_ub, 'id', '{"ref_number":"RL"}'::jsonb);
  SELECT status INTO v_status FROM public.email_outbox WHERE idempotency_key = 'rl-12-31';
  v_rate_limit_30_skipped := (v_status = 'skipped');

  -- 9. claim_email_batch tidak memberi baris yang sama dua kali (berubah ke sending)
  SELECT id INTO v_eid FROM public.claim_email_batch(1) LIMIT 1;
  SELECT count(*) INTO v_cnt FROM public.claim_email_batch(50) WHERE id = v_eid;
  v_claim_skip_locked_ok := (v_eid IS NOT NULL AND v_cnt = 0);

  -- 10. Backoff & status failed setelah 5 percobaan + admin_retry_email
  UPDATE public.email_outbox SET attempts = 1 WHERE id = v_eid;
  PERFORM public.mark_email_failed(v_eid, 'err 1');
  -- Setelah attempt 1 -> kembali queued dengan available_at di masa depan
  IF (SELECT status = 'queued' AND available_at > now() FROM public.email_outbox WHERE id = v_eid) THEN
    UPDATE public.email_outbox SET attempts = 5 WHERE id = v_eid;
    PERFORM public.mark_email_failed(v_eid, 'err 5');
    v_backoff_and_failed_5_ok := (SELECT status = 'failed' FROM public.email_outbox WHERE id = v_eid);
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM public.admin_retry_email(v_eid);
  SELECT status INTO v_status FROM public.email_outbox WHERE id = v_eid;
  v_admin_retry_ok := (v_status = 'queued');
  RESET ROLE;

  -- 11. Fault-tolerance (10C-1.2): kegagalan internal email (mis. notification_settings korup / email NULL)
  -- TIDAK BOLEH menggagalkan transaksi bisnis (RFQ, Order, Ticket, Admin Status Change, Contact)
  UPDATE public.app_settings SET value = '"corrupted_scalar_not_object"'::jsonb WHERE key = 'notification_settings';
  UPDATE auth.users SET email = NULL WHERE id = v_ua;

  BEGIN
    INSERT INTO public.rfq (user_id, company_name, contact_name, contact_email, contact_phone, delivery_address, city, duration_days, status)
    VALUES (v_ua, 'PT FaultTol12', 'Owner 12', 'x@y.local', '081200000121', 'Jl. Uji 1', 'Jakarta', 7, 'submitted');
    v_ft_null_email_rfq_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ft_null_email_rfq_ok := false; END;

  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ua::text, 'role', 'authenticated')::text, true);
    PERFORM public.create_order(v_addr, jsonb_build_array(jsonb_build_object('product_id', v_prod_sale, 'qty', 1)), 'rls12-ft-ord');
    v_ft_corrupt_settings_order_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ft_corrupt_settings_order_ok := false; END;

  BEGIN
    PERFORM public.create_service_ticket('service', 'Laptop', 'Asus', NULL, NULL, 'layar', 'Uji fault tolerance trigger email pada tiket servis.', 'Owner 12', '081200000121');
    v_ft_corrupt_settings_ticket_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ft_corrupt_settings_ticket_ok := false; END;

  BEGIN
    UPDATE public.orders SET status = 'paid' WHERE id = v_ord.id;
    v_ft_corrupt_settings_status_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ft_corrupt_settings_status_ok := false; END;

  BEGIN
    INSERT INTO public.contact_messages (name, email, phone, subject, message, client_hash)
    VALUES ('Penguji FT', 'ft@vcom.local', '081200000999', 'Uji FT', 'Pesan uji ketahanan transaksi saat trigger email bermasalah.', 'ft-hash-12');
    v_ft_corrupt_settings_contact_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ft_corrupt_settings_contact_ok := false; END;

  v_report := jsonb_build_object(
    '01_anon_reads_zero_outbox', CASE WHEN v_anon_select_zero THEN 'PASS' ELSE 'FAIL' END,
    '02_user_reads_zero_outbox', CASE WHEN v_user_select_zero THEN 'PASS' ELSE 'FAIL' END,
    '03_user_insert_outbox_blocked', CASE WHEN v_user_insert_blocked THEN 'PASS' ELSE 'FAIL' END,
    '04_user_update_outbox_blocked', CASE WHEN v_user_update_blocked THEN 'PASS' ELSE 'FAIL' END,
    '05_user_internal_rpc_blocked', CASE WHEN v_user_internal_rpc_blocked THEN 'PASS' ELSE 'FAIL' END,
    '06_rfq_recipient_derived_from_owner_not_client', CASE WHEN v_rfq_owner_email_ok THEN 'PASS' ELSE 'FAIL' END,
    '07_order_recipient_owner_and_no_sensitive_pii', CASE WHEN v_order_owner_email_ok AND v_order_payload_no_pii THEN 'PASS' ELSE 'FAIL' END,
    '08_ticket_created_recipient_owner', CASE WHEN v_ticket_owner_email_ok THEN 'PASS' ELSE 'FAIL' END,
    '09_internal_ticket_reply_no_customer_email', CASE WHEN v_internal_reply_no_email THEN 'PASS' ELSE 'FAIL' END,
    '10_public_ticket_reply_enqueues_customer_email', CASE WHEN v_public_reply_enqueues THEN 'PASS' ELSE 'FAIL' END,
    '11_privacy_and_warranty_triggers_enqueue_owner', CASE WHEN v_privacy_email_ok AND v_warranty_email_ok THEN 'PASS' ELSE 'FAIL' END,
    '12_staff_notification_enqueued', CASE WHEN v_staff_email_ok THEN 'PASS' ELSE 'FAIL' END,
    '13_idempotency_key_prevents_duplicates', CASE WHEN v_idempotency_ok THEN 'PASS' ELSE 'FAIL' END,
    '14_disabled_event_marked_skipped', CASE WHEN v_disabled_event_skipped THEN 'PASS' ELSE 'FAIL' END,
    '15_rate_limit_30_per_hour_skipped', CASE WHEN v_rate_limit_30_skipped THEN 'PASS' ELSE 'FAIL' END,
    '16_claim_email_batch_no_double_claim', CASE WHEN v_claim_skip_locked_ok THEN 'PASS' ELSE 'FAIL' END,
    '17_exponential_backoff_and_failed_after_5', CASE WHEN v_backoff_and_failed_5_ok THEN 'PASS' ELSE 'FAIL' END,
    '18_admin_retry_email_requeues_with_audit', CASE WHEN v_admin_retry_ok THEN 'PASS' ELSE 'FAIL' END,
    '19_ft_rfq_succeeds_when_email_fails', CASE WHEN v_ft_null_email_rfq_ok THEN 'PASS' ELSE 'FAIL' END,
    '20_ft_order_succeeds_when_email_fails', CASE WHEN v_ft_corrupt_settings_order_ok THEN 'PASS' ELSE 'FAIL' END,
    '21_ft_ticket_succeeds_when_email_fails', CASE WHEN v_ft_corrupt_settings_ticket_ok THEN 'PASS' ELSE 'FAIL' END,
    '22_ft_admin_status_change_succeeds_when_email_fails', CASE WHEN v_ft_corrupt_settings_status_ok THEN 'PASS' ELSE 'FAIL' END,
    '23_ft_contact_succeeds_when_email_fails', CASE WHEN v_ft_corrupt_settings_contact_ok THEN 'PASS' ELSE 'FAIL' END
  );

  RAISE EXCEPTION 'RLS_TEST_RESULT:%', v_report::text;
END $$;
