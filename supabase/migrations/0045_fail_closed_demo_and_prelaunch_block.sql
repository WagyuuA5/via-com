-- =============================================================================
-- Migration 0045: Fail-Closed Data Contoh (anon = 0 baris is_demo) & Pemblokir Prelaunch
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- 1. list_approved_reviews() tidak pernah mengembalikan baris is_demo = true
-- 2. RLS client_logos untuk anon & non-admin tidak pernah mengembalikan is_demo = true
-- 3. admin_prelaunch_status() menjadikan data demo/contoh sebagai PEMBLOKIR ('block')
-- =============================================================================

-- 1. Perbarui list_approved_reviews (signature IDENTIK) -> blokir is_demo untuk publik
CREATE OR REPLACE FUNCTION public.list_approved_reviews(
  p_featured_only boolean DEFAULT false,
  p_product_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  service_type text,
  product_id uuid,
  rating smallint,
  content text,
  display_name text,
  author_role text,
  company text,
  is_verified boolean,
  admin_reply text,
  admin_replied_at timestamptz,
  is_featured boolean,
  is_demo boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    r.id,
    r.service_type,
    r.product_id,
    r.rating,
    r.content,
    r.display_name,
    r.author_role,
    r.company,
    r.is_verified,
    r.admin_reply,
    r.admin_replied_at,
    r.is_featured,
    r.is_demo,
    r.created_at
  FROM public.reviews r
  WHERE r.status = 'approved'
    AND r.is_demo = false
    AND (NOT COALESCE(p_featured_only, false) OR r.is_featured = true)
    AND (p_product_id IS NULL OR r.product_id = p_product_id)
  ORDER BY r.is_featured DESC, r.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
$$;

-- 2. Perketat RLS public.client_logos agar anon & non-admin tidak bisa mengambil baris is_demo = true
DROP POLICY IF EXISTS client_logos_select_anon ON public.client_logos;
CREATE POLICY client_logos_select_anon
  ON public.client_logos
  FOR SELECT
  TO anon
  USING (is_active = true AND archived_at IS NULL AND is_demo = false);

DROP POLICY IF EXISTS client_logos_select ON public.client_logos;
CREATE POLICY client_logos_select
  ON public.client_logos
  FOR SELECT
  TO authenticated
  USING ((is_active = true AND archived_at IS NULL AND is_demo = false) OR public.is_admin());

-- 3. Perbarui admin_prelaunch_status (signature IDENTIK) -> data demo/contoh menjadi 'block'
CREATE OR REPLACE FUNCTION public.admin_prelaunch_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_company jsonb; v_commerce jsonb; v_delivery jsonb; v_warranty jsonb; v_notif jsonb;
  v_mfa_req boolean := false; v_admins_total int := 0; v_admins_mfa int := 0;
  v_test_users int := 0; v_demo_products int := 0; v_demo_posts int := 0;
  v_demo_posts_pub int := 0; v_demo_warranties int := 0;
  v_demo_reviews int := 0; v_demo_clients int := 0;
  v_prod_no_img int := 0; v_zones_active int := 0;
  v_email_failed int := 0; v_cron_email_active boolean := false;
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
  SELECT count(DISTINCT p.id) INTO v_admins_mfa FROM public.profiles p JOIN auth.mfa_factors f ON f.user_id = p.id AND f.status = 'verified' WHERE p.role = 'admin';
  SELECT count(*) INTO v_test_users FROM auth.users WHERE email ~* '^(uji-|e2e-|user\.uji|admin\.uji)';
  SELECT count(*) INTO v_demo_products FROM public.products WHERE is_demo = true AND is_active = true;
  SELECT count(*) INTO v_demo_posts FROM public.posts WHERE is_demo = true;
  SELECT count(*) INTO v_demo_posts_pub FROM public.posts WHERE is_demo = true AND status = 'published';
  SELECT count(*) INTO v_demo_warranties FROM public.warranties WHERE is_demo = true AND status <> 'void';
  SELECT count(*) INTO v_demo_reviews FROM public.reviews WHERE is_demo = true;
  SELECT count(*) INTO v_demo_clients FROM public.client_logos WHERE is_demo = true AND archived_at IS NULL;
  SELECT count(*) INTO v_prod_no_img FROM public.products WHERE is_active = true AND (images IS NULL OR cardinality(images) = 0);
  SELECT count(*) INTO v_zones_active FROM public.delivery_zones WHERE is_active = true;
  SELECT count(*) INTO v_email_failed FROM public.email_outbox WHERE status = 'failed';
  BEGIN
    SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vcom_send_emails' AND active = true) INTO v_cron_email_active;
  EXCEPTION WHEN OTHERS THEN v_cron_email_active := false; END;

  v_checks := v_checks || jsonb_build_array(
    jsonb_build_object('key','company_profile','label','Profil perusahaan terisi lengkap',
      'status', CASE WHEN v_company IS NOT NULL AND COALESCE(trim(v_company ->> 'company_legal_name'),'')<>'' AND COALESCE(trim(v_company ->> 'email'),'')<>'' AND COALESCE(trim(v_company ->> 'phone'),'')<>'' AND COALESCE(trim(v_company ->> 'office_address'),'')<>'' AND COALESCE(trim(v_company ->> 'operating_hours'),'')<>'' THEN 'ok' ELSE 'block' END,
      'detail','Nama usaha, email, telepon, alamat kantor, dan jam operasional pada app_settings.company_profile.','fix_path','/admin/pengaturan'),
    jsonb_build_object('key','commerce_settings','label','Rekening bank, penjual invoice, pajak & kebijakan retur',
      'status', CASE WHEN v_commerce IS NOT NULL AND COALESCE(trim(v_commerce -> 'bank_transfer' ->> 'account_number'),'')<>'' AND COALESCE(trim(v_commerce -> 'invoice_seller' ->> 'legal_name'),'')<>'' AND (v_commerce -> 'prices_include_tax') IS NOT NULL AND jsonb_typeof(v_commerce -> 'prices_include_tax')='boolean' AND COALESCE(trim(v_commerce -> 'return_policy_summary'),'')<>'' THEN 'ok' ELSE 'block' END,
      'detail','Rekening aktif, identitas penjual invoice, prices_include_tax tidak null, dan ringkasan retur.','fix_path','/admin/pengaturan'),
    jsonb_build_object('key','delivery_schedule_and_zones','label','Jadwal pengantaran & zona aktif',
      'status', CASE WHEN v_delivery IS NOT NULL AND v_zones_active > 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s zona pengantaran aktif; pastikan tarif & koordinat gudang sudah data operasional nyata.', v_zones_active),'fix_path','/admin/pengantaran'),
    jsonb_build_object('key','warranty_default_months','label','Masa garansi bawaan (warranty_config.default_months)',
      'status', CASE WHEN v_warranty IS NOT NULL AND jsonb_typeof(v_warranty -> 'default_months')='number' THEN 'ok' ELSE 'warn' END,
      'detail','Diperlukan agar registrasi garansi pesanan memiliki durasi bawaan.','fix_path','/admin/pengaturan'),
    jsonb_build_object('key','notification_staff_emails','label','Email penerima notifikasi staf terisi',
      'status', CASE WHEN v_notif IS NOT NULL AND jsonb_array_length(COALESCE(v_notif -> 'staff_emails','[]'::jsonb)) > 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s alamat email staf terdaftar.', jsonb_array_length(COALESCE(v_notif -> 'staff_emails','[]'::jsonb))),'fix_path','/admin/pengaturan'),
    jsonb_build_object('key','admin_mfa_required','label','Kewajiban MFA Admin aktif (admin_mfa_required = true)',
      'status', CASE WHEN v_mfa_req THEN 'ok' ELSE 'block' END,
      'detail', CASE WHEN v_mfa_req THEN 'Aktif.' ELSE 'Belum aktif — aktifkan setelah semua admin mendaftarkan TOTP.' END,'fix_path','/admin/keamanan'),
    jsonb_build_object('key','all_admins_have_mfa','label','Seluruh admin memiliki MFA TOTP terverifikasi',
      'status', CASE WHEN v_admins_total > 0 AND v_admins_mfa = v_admins_total THEN 'ok' ELSE 'block' END,
      'detail', format('%s dari %s admin telah memverifikasi MFA TOTP.', v_admins_mfa, v_admins_total),'fix_path','/admin/keamanan'),
    jsonb_build_object('key','no_test_accounts','label','Tidak ada akun uji (uji-* / e2e-*)',
      'status', CASE WHEN v_test_users = 0 THEN 'ok' ELSE 'block' END,
      'detail', format('%s akun uji terdeteksi di auth.users.', v_test_users),'fix_path','/admin/pengguna'),
    jsonb_build_object('key','no_demo_data','label','Tidak ada data demo/contoh aktif (produk, artikel, garansi, ulasan, klien)',
      'status', CASE WHEN (v_demo_products + v_demo_posts + v_demo_warranties + v_demo_reviews + v_demo_clients) = 0 THEN 'ok' ELSE 'block' END,
      'detail', format('Produk demo: %s, artikel demo: %s (%s terbit), garansi demo: %s, ulasan contoh: %s, klien contoh: %s.', v_demo_products, v_demo_posts, v_demo_posts_pub, v_demo_warranties, v_demo_reviews, v_demo_clients),'fix_path','/admin/peluncuran'),
    jsonb_build_object('key','products_have_images','label','Semua produk aktif memiliki foto asli',
      'status', CASE WHEN v_prod_no_img = 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s produk aktif belum memiliki gambar.', v_prod_no_img),'fix_path','/admin/produk'),
    jsonb_build_object('key','email_outbox_healthy','label','Tidak ada email transaksional gagal (status failed)',
      'status', CASE WHEN v_email_failed = 0 THEN 'ok' ELSE 'warn' END,
      'detail', format('%s email berstatus failed di email_outbox.', v_email_failed),'fix_path','/admin/email'),
    jsonb_build_object('key','email_cron_active','label','Jadwal pg_cron pengiriman email (vcom_send_emails) aktif',
      'status', CASE WHEN v_cron_email_active THEN 'ok' ELSE 'warn' END,
      'detail', CASE WHEN v_cron_email_active THEN 'Job cron vcom_send_emails aktif.' ELSE 'Job cron vcom_send_emails belum dijadwalkan (lihat docs/OPERATIONS.md).' END,'fix_path','/admin/email')
  );

  RETURN jsonb_build_object(
    'checks', v_checks,
    'demo_counts', jsonb_build_object(
      'products', v_demo_products,
      'posts', v_demo_posts,
      'warranties', v_demo_warranties,
      'reviews', v_demo_reviews,
      'clients', v_demo_clients
    )
  );
END;
$function$;
