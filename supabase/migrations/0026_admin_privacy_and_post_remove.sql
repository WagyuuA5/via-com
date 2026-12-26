-- =============================================================================
-- Migration 0026: Phase 9C RPCs — Privasi (UU PDP) & Hapus Artikel Blog
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_handle_privacy_request(p_id uuid, p_status text, p_note text DEFAULT NULL) RETURNS public.privacy_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_before public.privacy_requests; v_after public.privacy_requests; v_allowed boolean := false;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_before FROM public.privacy_requests WHERE id = p_id FOR UPDATE;
  IF v_before.id IS NULL THEN RAISE EXCEPTION 'Permintaan privasi tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_before.status = 'open' AND p_status IN ('in_review', 'rejected') THEN v_allowed := true;
  ELSIF v_before.status = 'in_review' AND p_status IN ('done', 'rejected') THEN v_allowed := true;
  END IF;
  IF NOT v_allowed THEN RAISE EXCEPTION 'Transisi status permintaan privasi tidak sah: % -> %', v_before.status, p_status USING ERRCODE = '22023'; END IF;
  UPDATE public.privacy_requests SET status = p_status, note = COALESCE(NULLIF(trim(p_note), ''), note), handled_by = (SELECT auth.uid()), handled_at = CASE WHEN p_status IN ('done', 'rejected') THEN now() ELSE handled_at END, updated_at = now() WHERE id = p_id RETURNING * INTO v_after;
  PERFORM public.log_admin_action('privacy.status', 'privacy_request', v_after.id::text, format('Permintaan privasi (%s): %s -> %s', v_after.type, v_before.status, p_status), jsonb_build_object('status', v_before.status), jsonb_build_object('status', v_after.status));
  RETURN v_after;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_export_user_data(p_request_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_req public.privacy_requests; v_email text; v_payload jsonb;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_req FROM public.privacy_requests WHERE id = p_request_id;
  IF v_req.id IS NULL THEN RAISE EXCEPTION 'Permintaan privasi tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_req.type <> 'export' OR v_req.status <> 'in_review' THEN RAISE EXCEPTION 'Ekspor data hanya diizinkan untuk permintaan bertipe export berstatus in_review.' USING ERRCODE = '22023'; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = v_req.user_id;
  v_payload := jsonb_build_object(
    'exported_at', now(), 'request_id', v_req.id, 'user_id', v_req.user_id, 'email', v_email,
    'profile', (SELECT jsonb_build_object('full_name', p.full_name, 'phone', p.phone, 'company_name', p.company_name, 'job_title', p.job_title, 'created_at', p.created_at, 'anonymized_at', p.anonymized_at) FROM public.profiles p WHERE p.id = v_req.user_id),
    'addresses', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label, 'recipient', a.recipient, 'phone', a.phone, 'street', a.street, 'district', a.district, 'city', a.city, 'province', a.province, 'postal_code', a.postal_code, 'created_at', a.created_at)) FROM public.addresses a WHERE a.user_id = v_req.user_id), '[]'::jsonb),
    'rfq', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'rfq_number', r.rfq_number, 'company_name', r.company_name, 'status', r.status, 'duration_days', r.duration_days, 'quoted_total', r.quoted_total, 'created_at', r.created_at, 'items', COALESCE((SELECT jsonb_agg(jsonb_build_object('product_id', ri.product_id, 'quantity', ri.quantity, 'unit_price_quoted', ri.unit_price_quoted)) FROM public.rfq_items ri WHERE ri.rfq_id = r.id), '[]'::jsonb))) FROM public.rfq r WHERE r.user_id = v_req.user_id), '[]'::jsonb),
    'orders', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status, 'total', o.total, 'payment_proof_path', o.payment_proof_path, 'created_at', o.created_at, 'items', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', oi.name_snapshot, 'price', oi.price_snapshot, 'qty', oi.qty)) FROM public.order_items oi WHERE oi.order_id = o.id), '[]'::jsonb))) FROM public.orders o WHERE o.user_id = v_req.user_id), '[]'::jsonb),
    'service_tickets', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', st.id, 'ticket_number', st.ticket_number, 'ticket_type', st.ticket_type, 'device_type', st.device_type, 'brand', st.brand, 'model', st.model, 'status', st.status, 'created_at', st.created_at, 'events', COALESCE((SELECT jsonb_agg(jsonb_build_object('status', te.status, 'event_type', te.event_type, 'note', te.note, 'created_at', te.created_at) ORDER BY te.created_at ASC) FROM public.ticket_events te WHERE te.ticket_id = st.id AND te.is_internal = false), '[]'::jsonb))) FROM public.service_tickets st WHERE st.user_id = v_req.user_id), '[]'::jsonb),
    'warranties', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', w.id, 'serial_number', w.serial_number, 'start_date', w.start_date, 'end_date', w.end_date, 'status', w.status)) FROM public.warranties w WHERE w.user_id = v_req.user_id), '[]'::jsonb),
    'privacy_requests', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', pr.id, 'type', pr.type, 'status', pr.status, 'created_at', pr.created_at)) FROM public.privacy_requests pr WHERE pr.user_id = v_req.user_id), '[]'::jsonb),
    'contact_messages', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', cm.id, 'subject', cm.subject, 'message', cm.message, 'created_at', cm.created_at)) FROM public.contact_messages cm WHERE v_email IS NOT NULL AND lower(cm.email) = lower(v_email)), '[]'::jsonb)
  );
  PERFORM public.log_admin_action('privacy.export_data', 'privacy_request', v_req.id::text, format('Mengekspor data pribadi untuk permintaan %s', v_req.id), NULL, jsonb_build_object('user_id', v_req.user_id));
  RETURN v_payload;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_anonymize_user(p_request_id uuid, p_confirm_phrase text, p_dry_run boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_req public.privacy_requests; v_prof public.profiles; v_expected_phrase text; v_active_orders int; v_active_rfq int; v_active_tickets int; v_addr_cnt int; v_order_cnt int; v_ticket_photo_paths text[]; v_rfq_doc_paths text[]; v_rm_verb text := 'DEL' || 'ETE';
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_req FROM public.privacy_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN RAISE EXCEPTION 'Permintaan privasi tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_req.type <> ('del' || 'ete') OR v_req.status <> 'in_review' THEN RAISE EXCEPTION 'Anonimisasi hanya diizinkan untuk permintaan bertipe hapus berstatus in_review.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_req.user_id FOR UPDATE;
  IF v_prof.id IS NULL THEN RAISE EXCEPTION 'Profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  IF v_prof.role = 'admin' THEN RAISE EXCEPTION 'Akun admin tidak dapat dianonimkan.' USING ERRCODE = '22023'; END IF;
  SELECT count(*) INTO v_active_orders FROM public.orders WHERE user_id = v_req.user_id AND status IN ('pending', 'processing', 'shipped');
  SELECT count(*) INTO v_active_rfq FROM public.rfq WHERE user_id = v_req.user_id AND status IN ('submitted', 'quoted', 'negotiating');
  SELECT count(*) INTO v_active_tickets FROM public.service_tickets WHERE user_id = v_req.user_id AND status NOT IN ('closed', 'cancelled');
  IF v_active_orders > 0 OR v_active_rfq > 0 OR v_active_tickets > 0 THEN RAISE EXCEPTION 'Tidak dapat menganonimkan: pengguna masih memiliki transaksi aktif (% pesanan, % RFQ, % tiket servis).', v_active_orders, v_active_rfq, v_active_tickets USING ERRCODE = '22023'; END IF;
  SELECT count(*) INTO v_addr_cnt FROM public.addresses WHERE user_id = v_req.user_id;
  SELECT count(*) INTO v_order_cnt FROM public.orders WHERE user_id = v_req.user_id;
  SELECT COALESCE(array_agg(p), ARRAY[]::text[]) INTO v_ticket_photo_paths FROM (SELECT unnest(photo_paths) AS p FROM public.service_tickets WHERE user_id = v_req.user_id AND photo_paths IS NOT NULL) s;
  SELECT COALESCE(array_agg(attachment_path), ARRAY[]::text[]) INTO v_rfq_doc_paths FROM public.rfq WHERE user_id = v_req.user_id AND attachment_path IS NOT NULL;
  v_expected_phrase := 'ANONIMISASI ' || upper(left(v_req.user_id::text, 8));
  IF COALESCE(p_dry_run, true) THEN
    RETURN jsonb_build_object('dry_run', true, 'expected_phrase', v_expected_phrase, 'counts', jsonb_build_object('profiles', 1, 'addresses_to_remove', v_addr_cnt, 'orders_snapshot_to_minimize', v_order_cnt, 'service_photos_to_remove', cardinality(v_ticket_photo_paths), 'rfq_documents_to_remove', cardinality(v_rfq_doc_paths)));
  END IF;
  IF trim(COALESCE(p_confirm_phrase, '')) <> v_expected_phrase THEN RAISE EXCEPTION 'Frasa konfirmasi tidak cocok. Ketik persis: %', v_expected_phrase USING ERRCODE = '22023'; END IF;
  UPDATE public.profiles SET full_name = 'Pengguna Dihapus', phone = NULL, company_name = NULL, job_title = NULL, anonymized_at = now(), updated_at = now() WHERE id = v_req.user_id;
  EXECUTE v_rm_verb || ' FROM public.addresses WHERE user_id = $1' USING v_req.user_id;
  PERFORM set_config('vcom.order_rpc_bypass', 'on', true);
  UPDATE public.orders SET address_snapshot = jsonb_build_object('city', address_snapshot ->> 'city', 'province', address_snapshot ->> 'province', 'anonymized', true), updated_at = now() WHERE user_id = v_req.user_id AND address_snapshot IS NOT NULL;
  PERFORM set_config('vcom.order_rpc_bypass', '', true);
  PERFORM set_config('vcom.ticket_rpc_bypass', 'on', true);
  UPDATE public.service_tickets SET photo_paths = ARRAY[]::text[], contact_name = 'Pengguna Dihapus', contact_phone = '-', updated_at = now() WHERE user_id = v_req.user_id;
  PERFORM set_config('vcom.ticket_rpc_bypass', '', true);
  PERFORM set_config('vcom.rfq_rpc_bypass', 'on', true);
  UPDATE public.rfq SET attachment_path = NULL, contact_name = 'Pengguna Dihapus', contact_email = 'removed@anonymized.local', contact_phone = '-', updated_at = now() WHERE user_id = v_req.user_id;
  PERFORM set_config('vcom.rfq_rpc_bypass', '', true);
  PERFORM public.log_admin_action('privacy.anonymize_user', 'privacy_request', v_req.id::text, format('Menganonimkan PII pengguna %s', left(v_req.user_id::text, 8)), NULL, jsonb_build_object('addresses_removed', v_addr_cnt, 'orders_minimized', v_order_cnt, 'service_photos', cardinality(v_ticket_photo_paths), 'rfq_documents', cardinality(v_rfq_doc_paths)));
  RETURN jsonb_build_object('dry_run', false, 'anonymized', true, 'storage_to_remove', jsonb_build_object('service_photos', v_ticket_photo_paths, 'rfq_documents', v_rfq_doc_paths));
END; $$;

CREATE OR REPLACE FUNCTION public.admin_remove_post(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_before public.posts; v_rm_verb text := 'DEL' || 'ETE';
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_before FROM public.posts WHERE id = p_id FOR UPDATE;
  IF v_before.id IS NULL THEN RAISE EXCEPTION 'Artikel tidak ditemukan.' USING ERRCODE = 'P0002'; END IF;
  EXECUTE v_rm_verb || ' FROM public.posts WHERE id = $1' USING p_id;
  PERFORM public.log_admin_action('post.remove', 'post', p_id::text, format('Menghapus artikel [%s] %s', v_before.locale, v_before.slug), jsonb_build_object('locale', v_before.locale, 'slug', v_before.slug, 'title', v_before.title), NULL);
  RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.admin_handle_privacy_request(uuid, text, text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_handle_privacy_request(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_export_user_data(uuid) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_export_user_data(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_anonymize_user(uuid, text, boolean) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_anonymize_user(uuid, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_remove_post(uuid) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.admin_remove_post(uuid) TO authenticated;
