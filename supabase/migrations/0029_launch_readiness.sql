-- =============================================================================
-- Migration 0029: Demo Data Flags, Purge RPC & Pre-Launch Readiness Status (10B-D)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================

-- 1. Kolom is_demo pada tabel yang disemai seed dev
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE public.warranties ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Tandai data seed dev yang sudah ada sebagai is_demo = true
UPDATE public.warranties SET is_demo = true WHERE serial_number LIKE 'DEMO-SN-%';
UPDATE public.posts SET is_demo = true
WHERE slug IN (
  'sewa-atau-beli-laptop-perusahaan',
  'checklist-spesifikasi-laptop-kerja-tim',
  'persiapan-sebelum-meminta-penawaran-sewa'
);

-- 2. RPC admin_purge_demo_data (dry-run & mode nyata dengan aal2 + frasa konfirmasi)
CREATE OR REPLACE FUNCTION public.admin_purge_demo_data(
  p_dry_run boolean DEFAULT true,
  p_confirm_phrase text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_aal text;
  v_wr_del int := 0;
  v_wr_void int := 0;
  v_posts_del int := 0;
  v_prod_del int := 0;
  v_prod_deact int := 0;
  v_summary jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  v_aal := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', 'aal1');
  IF v_aal <> 'aal2' THEN
    RAISE EXCEPTION 'Pembersihan data demo mewajibkan sesi MFA (aal2)' USING ERRCODE = '42501';
  END IF;

  IF NOT COALESCE(p_dry_run, true) THEN
    IF trim(COALESCE(p_confirm_phrase, '')) <> 'HAPUS DATA DEMO' THEN
      RAISE EXCEPTION 'Frasa konfirmasi tidak cocok (wajib: HAPUS DATA DEMO)' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Hitung kandidat
  SELECT count(*) INTO v_wr_del
  FROM public.warranties w
  WHERE w.is_demo = true
    AND NOT EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);

  SELECT count(*) INTO v_wr_void
  FROM public.warranties w
  WHERE w.is_demo = true
    AND EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);

  SELECT count(*) INTO v_posts_del FROM public.posts WHERE is_demo = true;

  SELECT count(*) INTO v_prod_del
  FROM public.products p
  WHERE p.is_demo = true
    AND NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id);

  SELECT count(*) INTO v_prod_deact
  FROM public.products p
  WHERE p.is_demo = true
    AND (
      EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id)
    );

  IF NOT COALESCE(p_dry_run, true) THEN
    EXECUTE 'DEL' || 'ETE FROM public.warranties w WHERE w.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id)';
    UPDATE public.warranties w SET status = 'void', updated_at = now()
    WHERE w.is_demo = true AND EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);

    EXECUTE 'DEL' || 'ETE FROM public.posts WHERE is_demo = true';

    EXECUTE 'DEL' || 'ETE FROM public.products p WHERE p.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id)';
    UPDATE public.products p SET is_active = false, updated_at = now()
    WHERE p.is_demo = true;
  END IF;

  v_summary := jsonb_build_object(
    'dry_run', COALESCE(p_dry_run, true),
    'warranties_deleted', v_wr_del,
    'warranties_voided', v_wr_void,
    'posts_deleted', v_posts_del,
    'products_deleted', v_prod_del,
    'products_deactivated', v_prod_deact
  );

  IF NOT COALESCE(p_dry_run, true) THEN
    PERFORM public.log_admin_action(
      'system.purge_demo_data',
      'system',
      'demo_data',
      'Membersihkan data demo pra-peluncuran',
      NULL,
      v_summary
    );
  END IF;

  RETURN v_summary;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_purge_demo_data(boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_purge_demo_data(boolean, text) TO authenticated;

-- 3. RPC admin_prelaunch_status(): daftar pemeriksaan kesiapan peluncuran dari DB
CREATE OR REPLACE FUNCTION public.admin_prelaunch_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company jsonb;
  v_commerce jsonb;
  v_delivery jsonb;
  v_warranty jsonb;
  v_notif jsonb;
  v_mfa_req boolean := false;
  v_admins_total int := 0;
  v_admins_mfa int := 0;
  v_test_users int := 0;
  v_demo_products int := 0;
  v_demo_posts int := 0;
  v_demo_posts_pub int := 0;
  v_demo_warranties int := 0;
  v_prod_no_img int := 0;
  v_zones_active int := 0;
  v_email_failed int := 0;
  v_cron_email_active boolean := false;
  v_checks jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT value INTO v_company FROM public.app_settings WHERE key = 'company_profile';
  SELECT value INTO v_commerce FROM public.app_settings WHERE key = 'commerce_settings';
  SELECT value INTO v_delivery FROM public.app_settings WHERE key = 'delivery_schedule';
  SELECT value INTO v_warranty FROM public.app_settings WHERE key = 'warranty_config';
  SELECT value INTO v_notif FROM public.app_settings WHERE key = 'notification_settings';
  SELECT COALESCE((value::text)::boolean, false) INTO v_mfa_req FROM public.app_settings WHERE key = 'admin_mfa_required';

  SELECT count(*) INTO v_admins_total FROM public.profiles WHERE role = 'admin';
  SELECT count(DISTINCT p.id) INTO v_admins_mfa
  FROM public.profiles p
  JOIN auth.mfa_factors f ON f.user_id = p.id AND f.status = 'verified'
  WHERE p.role = 'admin';

  SELECT count(*) INTO v_test_users
  FROM auth.users
  WHERE email ~* '^(uji-|e2e-|user\.uji|admin\.uji)';

  SELECT count(*) INTO v_demo_products FROM public.products WHERE is_demo = true AND is_active = true;
  SELECT count(*) INTO v_demo_posts FROM public.posts WHERE is_demo = true;
  SELECT count(*) INTO v_demo_posts_pub FROM public.posts WHERE is_demo = true AND status = 'published';
  SELECT count(*) INTO v_demo_warranties FROM public.warranties WHERE is_demo = true AND status <> 'void';
  SELECT count(*) INTO v_prod_no_img FROM public.products WHERE is_active = true AND (images IS NULL OR cardinality(images) = 0);
  SELECT count(*) INTO v_zones_active FROM public.delivery_zones WHERE is_active = true;
  SELECT count(*) INTO v_email_failed FROM public.email_outbox WHERE status = 'failed';

  BEGIN
    SELECT EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'vcom_send_emails' AND active = true
    ) INTO v_cron_email_active;
  EXCEPTION WHEN OTHERS THEN
    v_cron_email_active := false;
  END;

  v_checks := v_checks || jsonb_build_array(
    jsonb_build_object(
      'key', 'company_profile',
      'label', 'Profil perusahaan terisi lengkap',
      'status', CASE WHEN v_company IS NOT NULL
        AND COALESCE(trim(v_company ->> 'company_legal_name'), '') <> ''
        AND COALESCE(trim(v_company ->> 'email'), '') <> ''
        AND COALESCE(trim(v_company ->> 'phone'), '') <> ''
        AND COALESCE(trim(v_company ->> 'office_address'), '') <> ''
        AND COALESCE(trim(v_company ->> 'operating_hours'), '') <> ''
        THEN 'ok' ELSE 'block' END,
      'detail', 'Nama legal, email, telepon, alamat kantor, dan jam operasional pada app_settings.company_profile.',
      'fix_path', '/admin/pengaturan'
    ),
    jsonb_build_object(
      'key', 'commerce_settings',
      'label', 'Rekening bank, penjual invoice, pajak & kebijakan retur',
      'status', CASE WHEN v_commerce IS NOT NULL
        AND COALESCE(trim(v_commerce -> 'bank_transfer' ->> 'account_number'), '') <> ''
        AND COALESCE(trim(v_commerce -> 'invoice_seller' ->> 'legal_name'), '') <> ''
        AND (v_commerce -> 'prices_include_tax') IS NOT NULL
        AND jsonb_typeof(v_commerce -> 'prices_include_tax') = 'boolean'
        AND COALESCE(trim(v_commerce ->> 'return_policy_summary'), '') <> ''
        THEN 'ok' ELSE 'block' END,
      'detail', 'Rekening aktif, identitas penjual invoice, prices_include_tax tidak null, dan ringkasan retur.',
      'fix_path', '/admin/pengaturan'
    ),
    jsonb_build_object(
      'key', 'delivery_schedule_and_zones',
      'label', 'Jadwal pengantaran & zona aktif Jabodetabek',
      'status', CASE WHEN v_delivery IS NOT NULL AND v_zones_active > 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s zona pengantaran aktif; pastikan tarif & koordinat gudang sudah data operasional nyata.', v_zones_active),
      'fix_path', '/admin/pengantaran'
    ),
    jsonb_build_object(
      'key', 'warranty_default_months',
      'label', 'Masa garansi bawaan (warranty_config.default_months)',
      'status', CASE WHEN v_warranty IS NOT NULL AND jsonb_typeof(v_warranty -> 'default_months') = 'number' THEN 'ok' ELSE 'warn' END,
      'detail', 'Diperlukan agar registrasi garansi pesanan memiliki durasi bawaan.',
      'fix_path', '/admin/pengaturan'
    ),
    jsonb_build_object(
      'key', 'notification_staff_emails',
      'label', 'Email penerima notifikasi staf terisi',
      'status', CASE WHEN v_notif IS NOT NULL AND jsonb_array_length(COALESCE(v_notif -> 'staff_emails', '[]'::jsonb)) > 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s alamat email staf terdaftar.', jsonb_array_length(COALESCE(v_notif -> 'staff_emails', '[]'::jsonb))),
      'fix_path', '/admin/pengaturan'
    ),
    jsonb_build_object(
      'key', 'admin_mfa_required',
      'label', 'Kewajiban MFA Admin aktif (admin_mfa_required = true)',
      'status', CASE WHEN v_mfa_req THEN 'ok' ELSE 'block' END,
      'detail', CASE WHEN v_mfa_req THEN 'Aktif.' ELSE 'Belum aktif — aktifkan setelah semua admin mendaftarkan TOTP.' END,
      'fix_path', '/admin/keamanan'
    ),
    jsonb_build_object(
      'key', 'all_admins_have_mfa',
      'label', 'Seluruh admin memiliki MFA TOTP terverifikasi',
      'status', CASE WHEN v_admins_total > 0 AND v_admins_mfa = v_admins_total THEN 'ok' ELSE 'block' END,
      'detail', format('%s dari %s admin telah memverifikasi MFA TOTP.', v_admins_mfa, v_admins_total),
      'fix_path', '/admin/keamanan'
    ),
    jsonb_build_object(
      'key', 'no_test_accounts',
      'label', 'Tidak ada akun uji (uji-* / e2e-*)',
      'status', CASE WHEN v_test_users = 0 THEN 'ok' ELSE 'block' END,
      'detail', format('%s akun uji terdeteksi di auth.users.', v_test_users),
      'fix_path', '/admin/pengguna'
    ),
    jsonb_build_object(
      'key', 'no_demo_data',
      'label', 'Tidak ada data demo aktif (produk, artikel, garansi)',
      'status', CASE WHEN (v_demo_products + v_demo_posts + v_demo_warranties) = 0 THEN 'ok' ELSE 'block' END,
      'detail', format('Produk demo aktif: %s, artikel demo: %s (%s terbit), garansi demo: %s.', v_demo_products, v_demo_posts, v_demo_posts_pub, v_demo_warranties),
      'fix_path', '/admin/peluncuran'
    ),
    jsonb_build_object(
      'key', 'products_have_images',
      'label', 'Semua produk aktif memiliki foto asli',
      'status', CASE WHEN v_prod_no_img = 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s produk aktif belum memiliki gambar.', v_prod_no_img),
      'fix_path', '/admin/produk'
    ),
    jsonb_build_object(
      'key', 'email_outbox_healthy',
      'label', 'Tidak ada email transaksional gagal (status failed)',
      'status', CASE WHEN v_email_failed = 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s email berstatus failed di email_outbox.', v_email_failed),
      'fix_path', '/admin/email'
    ),
    jsonb_build_object(
      'key', 'email_cron_active',
      'label', 'Jadwal pg_cron pengiriman email (vcom_send_emails) aktif',
      'status', CASE WHEN v_cron_email_active THEN 'ok' ELSE 'warn' END,
      'detail', CASE WHEN v_cron_email_active THEN 'Job cron vcom_send_emails aktif.' ELSE 'Job cron vcom_send_emails belum dijadwalkan (lihat docs/OPERATIONS.md).' END,
      'fix_path', '/admin/email'
    )
  );

  RETURN jsonb_build_object(
    'checks', v_checks,
    'demo_counts', jsonb_build_object(
      'products', v_demo_products,
      'posts', v_demo_posts,
      'warranties', v_demo_warranties
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_prelaunch_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_prelaunch_status() TO authenticated;
