-- ==========================================================================
-- RLS Test 20: Pengantaran Seluruh Indonesia & Negosiasi Ongkir (Migration 0041)
-- Rollback-safe: seluruh data uji dibatalkan lewat ROLLBACK.
-- ==========================================================================
BEGIN;

DO $$
DECLARE
  v_admin_id uuid := '00000000-0000-4000-8000-000000000201';
  v_cust_a   uuid := '00000000-0000-4000-8000-000000000202';
  v_cust_b   uuid := '00000000-0000-4000-8000-000000000203';
  v_order_id uuid := '00000000-0000-4000-8000-000000000209';
  v_order    public.orders;
  v_rejected boolean := false;
  v_other_cnt integer := 0;
BEGIN
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES
    (v_admin_id, 'rls20-admin@vcom.test', 'x', now(), '{"provider":"email","providers":["email"]}', '{}', 'authenticated', 'authenticated'),
    (v_cust_a,   'rls20-a@vcom.test',     'x', now(), '{"provider":"email","providers":["email"]}', '{}', 'authenticated', 'authenticated'),
    (v_cust_b,   'rls20-b@vcom.test',     'x', now(), '{"provider":"email","providers":["email"]}', '{}', 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, role)
  VALUES
    (v_admin_id, 'RLS20 Admin', 'admin'),
    (v_cust_a,   'RLS20 Cust A', 'user'),
    (v_cust_b,   'RLS20 Cust B', 'user')
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

  INSERT INTO public.orders (
    id, user_id, order_number, status, subtotal, shipping_fee, total,
    payment_status, shipping_status, address_snapshot
  ) VALUES (
    v_order_id, v_cust_a, 'E2E-SHIP-20', 'pending', 5000000, 0, 5000000,
    'unpaid', 'pending_quote', '{"city":"Kota Surabaya","province":"Jawa Timur"}'::jsonb
  );

  -- 20.1 Pelanggan A TIDAK bisa menetapkan ongkir sendiri lewat admin_quote_order_shipping
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SET LOCAL ROLE authenticated;
  v_rejected := false;
  BEGIN
    PERFORM public.admin_quote_order_shipping(v_order_id, 1000, 'Kurir Sendiri', '1 hari', 24);
  EXCEPTION WHEN OTHERS THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'FAIL 20.1: pelanggan tidak boleh menetapkan ongkir'; END IF;

  -- 20.2 Pelanggan A TIDAK bisa bayar sebelum ongkir disetujui
  v_rejected := false;
  BEGIN
    PERFORM public.submit_payment_proof(v_order_id, v_cust_a::text || '/' || v_order_id::text || '/proof.webp');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'FAIL 20.2: pembayaran sebelum ongkir disetujui seharusnya ditolak'; END IF;

  -- 20.3 Admin menetapkan ongkir
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_order := public.admin_quote_order_shipping(v_order_id, 150000, 'JNE Trucking', '3-4 hari kerja', 48);
  IF v_order.shipping_status <> 'quoted' OR v_order.shipping_fee <> 150000 THEN
    RAISE EXCEPTION 'FAIL 20.3: admin quote gagal';
  END IF;

  -- 20.4 Pelanggan B TIDAK bisa melihat riwayat negosiasi milik Pelanggan A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SELECT count(*) INTO v_other_cnt FROM public.shipping_negotiation_events WHERE order_id = v_order_id;
  IF v_other_cnt <> 0 THEN RAISE EXCEPTION 'FAIL 20.4: pelanggan B melihat riwayat negosiasi pelanggan A'; END IF;

  -- 20.5 Pelanggan A mengajukan banding 3x (shipping_fee TIDAK berubah), banding ke-4 ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_order := public.customer_respond_shipping_quote(v_order_id, 'appeal', 100000, 'Mohon pertimbangkan ongkir kargo');
  IF v_order.shipping_fee <> 150000 OR v_order.shipping_appeal_count <> 1 THEN
    RAISE EXCEPTION 'FAIL 20.5a: banding mengubah ongkir langsung atau hitungan salah';
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_order := public.admin_resolve_shipping_appeal(v_order_id, 'counter', 125000, 'JNE Trucking', '3-4 hari kerja', 'Diskon ongkir');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_order := public.customer_respond_shipping_quote(v_order_id, 'appeal', 110000, 'Banding kedua untuk kargo');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_order := public.admin_resolve_shipping_appeal(v_order_id, 'reject', NULL, NULL, NULL, 'Sudah minimal');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_order := public.customer_respond_shipping_quote(v_order_id, 'appeal', 115000, 'Banding ketiga terakhir');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_order := public.admin_resolve_shipping_appeal(v_order_id, 'accept', 115000, 'JNE Trucking', '3-4 hari kerja', 'Disetujui');

  -- Banding ke-4 WAJIB ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_rejected := false;
  BEGIN
    PERFORM public.customer_respond_shipping_quote(v_order_id, 'appeal', 90000, 'Banding keempat harus ditolak');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'FAIL 20.5b: banding ke-4 seharusnya ditolak'; END IF;

  -- 20.6 Pelanggan A menyetujui ongkir -> batas bayar dimulai & submit_payment_proof diizinkan
  v_order := public.customer_respond_shipping_quote(v_order_id, 'approve');
  IF v_order.shipping_status <> 'approved' OR v_order.shipping_approved_at IS NULL OR v_order.expires_at IS NULL THEN
    RAISE EXCEPTION 'FAIL 20.6a: approval gagal mengatur batas bayar';
  END IF;
  v_order := public.submit_payment_proof(v_order_id, v_cust_a::text || '/' || v_order_id::text || '/proof.webp');
  IF v_order.payment_status <> 'proof_submitted' THEN
    RAISE EXCEPTION 'FAIL 20.6b: submit_payment_proof gagal setelah ongkir disetujui';
  END IF;
END $$;

ROLLBACK;
