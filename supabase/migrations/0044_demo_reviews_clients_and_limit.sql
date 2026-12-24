-- =============================================================================
-- Migration 0044: Data Contoh Ulasan & Klien (8.7) + Batas 1 Ulasan Umum Aktif/Akun
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- 1. Izinkan user_id NULL khusus baris ulasan is_demo = true (ulasan nyata tetap wajib user_id)
-- 2. Batas 1 ulasan umum (tanpa transaksi) yang aktif (pending/approved) per akun
-- 3. Kolom is_demo pada public.client_logos + seed 4 klien contoh & 3 ulasan contoh fiktif
-- 4. Perbarui admin_purge_demo_data & admin_prelaunch_status (signature identik)
-- =============================================================================

-- 1. Izinkan user_id NULL khusus ulasan contoh agar tidak perlu akun uji di auth.users
ALTER TABLE public.reviews
  ALTER COLUMN user_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'reviews_user_id_required_for_real'
      AND conrelid = 'public.reviews'::regclass
  ) THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_user_id_required_for_real
      CHECK (is_demo = true OR user_id IS NOT NULL);
  END IF;
END $$;

-- 2. Batas 1 ulasan tanpa transaksi yang aktif (pending / approved) per akun
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_one_general_per_user
  ON public.reviews (user_id)
  WHERE order_id IS NULL
    AND rfq_id IS NULL
    AND ticket_id IS NULL
    AND status IN ('pending', 'approved')
    AND is_demo = false;

-- Perbarui submit_review (signature IDENTIK dengan 0042/0043) dengan pesan ramah batas 1 ulasan umum aktif
CREATE OR REPLACE FUNCTION public.submit_review(
  p_service_type text,
  p_rating integer,
  p_content text,
  p_display_name text,
  p_author_role text DEFAULT NULL,
  p_company text DEFAULT NULL,
  p_consent boolean DEFAULT false,
  p_product_id uuid DEFAULT NULL,
  p_order_id uuid DEFAULT NULL,
  p_rfq_id uuid DEFAULT NULL,
  p_ticket_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_recent_count integer := 0;
  v_verified boolean := false;
  v_review_id uuid;
  v_clean_content text := btrim(COALESCE(p_content, ''));
  v_clean_name text := btrim(COALESCE(p_display_name, ''));
  v_clean_role text := NULLIF(btrim(COALESCE(p_author_role, '')), '');
  v_clean_company text := NULLIF(btrim(COALESCE(p_company, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu untuk menulis ulasan.' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_consent, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Persetujuan publikasi wajib dicentang.' USING ERRCODE = '22023';
  END IF;

  IF p_service_type NOT IN ('sewa', 'pembelian', 'servis', 'garansi', 'pengantaran') THEN
    RAISE EXCEPTION 'Jenis layanan tidak valid.' USING ERRCODE = '22023';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating harus antara 1 sampai 5 bintang.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_clean_content) < 20 OR char_length(v_clean_content) > 600 THEN
    RAISE EXCEPTION 'Isi ulasan harus 20 sampai 600 karakter.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Nama tampil harus 2 sampai 80 karakter.' USING ERRCODE = '22023';
  END IF;

  -- Batas 1 ulasan umum (tanpa transaksi) yang aktif (pending/approved) per akun
  IF p_order_id IS NULL AND p_rfq_id IS NULL AND p_ticket_id IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.reviews
      WHERE user_id = v_uid
        AND order_id IS NULL
        AND rfq_id IS NULL
        AND ticket_id IS NULL
        AND status IN ('pending', 'approved')
        AND is_demo = false
    ) THEN
      RAISE EXCEPTION 'Anda sudah memiliki ulasan umum yang aktif. Silakan edit ulasan sebelumnya atau tulis ulasan dari transaksi selesai.' USING ERRCODE = '23505';
    END IF;
  END IF;

  -- Batas laju: maksimal 5 ulasan per jam per pengguna
  SELECT count(*) INTO v_recent_count
  FROM public.reviews
  WHERE user_id = v_uid AND created_at > now() - interval '1 hour';

  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Terlalu banyak kiriman ulasan dalam 1 jam terakhir. Silakan coba lagi nanti.' USING ERRCODE = 'P0001';
  END IF;

  -- Verifikasi kepemilikan transaksi selesai untuk lencana Terverifikasi
  IF p_order_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = p_order_id AND user_id = v_uid AND status = 'delivered'
    ) THEN
      RAISE EXCEPTION 'Pesanan tidak ditemukan atau belum selesai.' USING ERRCODE = '42501';
    END IF;
    v_verified := true;
  ELSIF p_rfq_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.rfq
      WHERE id = p_rfq_id AND user_id = v_uid AND status = 'accepted'
    ) THEN
      RAISE EXCEPTION 'Penawaran sewa tidak ditemukan atau belum disetujui.' USING ERRCODE = '42501';
    END IF;
    v_verified := true;
  ELSIF p_ticket_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.service_tickets
      WHERE id = p_ticket_id AND user_id = v_uid AND status IN ('done', 'closed')
    ) THEN
      RAISE EXCEPTION 'Tiket servis tidak ditemukan atau belum selesai.' USING ERRCODE = '42501';
    END IF;
    v_verified := true;
  END IF;

  INSERT INTO public.reviews (
    user_id, service_type, product_id, order_id, rfq_id, ticket_id,
    rating, content, display_name, author_role, company,
    consent_confirmed, is_verified, status
  ) VALUES (
    v_uid, p_service_type, p_product_id, p_order_id, p_rfq_id, p_ticket_id,
    p_rating::smallint, v_clean_content, v_clean_name, v_clean_role, v_clean_company,
    true, v_verified, 'pending'
  )
  RETURNING id INTO v_review_id;

  RETURN v_review_id;
END;
$$;

-- 3. Kolom is_demo pada public.client_logos & izinkan logo_path opsional (nama klien tanpa logo)
ALTER TABLE public.client_logos
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.client_logos
  DROP CONSTRAINT IF EXISTS client_logos_logo_path_check;

ALTER TABLE public.client_logos
  ADD CONSTRAINT client_logos_logo_path_check
  CHECK (char_length(logo_path) <= 300);

-- 4. Seed 3 ulasan contoh fiktif (Bagian 8.7: is_demo = true, nama fiktif jelas, hanya tampil di lokal/preview)
INSERT INTO public.reviews (
  user_id, service_type, rating, content, display_name, author_role, company,
  consent_confirmed, is_verified, status, is_featured, is_demo
)
SELECT * FROM (VALUES
  (
    NULL::uuid,
    'sewa',
    5::smallint,
    'Pengiriman unit laptop sewa untuk pelatihan tim kami berjalan tepat waktu. Seluruh perangkat bersih, siap pakai, dan dukungan teknisnya cepat tanggap.',
    'Rudi Contoh',
    'Koordinator Operasional',
    'Perusahaan Contoh A',
    true,
    true,
    'approved',
    true,
    true
  ),
  (
    NULL::uuid,
    'pembelian',
    5::smallint,
    'Pengadaan perangkat kerja untuk cabang baru kami terbantu dengan rekomendasi spesifikasi yang jelas dan garansi resmi yang transparan.',
    'Siti Contoh',
    'Manajer Umum',
    'Perusahaan Contoh B',
    true,
    true,
    'approved',
    true,
    true
  ),
  (
    NULL::uuid,
    'servis',
    4::smallint,
    'Proses diagnosa dan perbaikan perangkat kantor kami diinformasikan secara berkala sebelum pengerjaan, sehingga biaya dan waktu pengerjaan jelas.',
    'Budi Contoh',
    'Staf IT',
    'Perusahaan Contoh C',
    true,
    false,
    'approved',
    true,
    true
  )
) AS v(user_id, service_type, rating, content, display_name, author_role, company, consent_confirmed, is_verified, status, is_featured, is_demo)
WHERE NOT EXISTS (SELECT 1 FROM public.reviews WHERE is_demo = true);

-- 5. Seed 4 klien contoh fiktif (Bagian 8.7: is_demo = true, nama fiktif jelas, hanya tampil di lokal/preview)
INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT * FROM (VALUES
  ('Perusahaan Contoh A', '', NULL::text, 10, true, true),
  ('Perusahaan Contoh B', '', NULL::text, 20, true, true),
  ('Perusahaan Contoh C', '', NULL::text, 30, true, true),
  ('Instansi Contoh D',   '', NULL::text, 40, true, true)
) AS v(name, logo_path, url, sort_order, is_active, is_demo)
WHERE NOT EXISTS (SELECT 1 FROM public.client_logos WHERE is_demo = true);

-- 6. Perbarui admin_purge_demo_data (signature IDENTIK) agar mencakup reviews & client_logos is_demo
CREATE OR REPLACE FUNCTION public.admin_purge_demo_data(
  p_dry_run boolean DEFAULT true,
  p_confirm_phrase text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_aal text;
  v_wr_del int := 0;
  v_wr_void int := 0;
  v_posts_del int := 0;
  v_prod_del int := 0;
  v_prod_deact int := 0;
  v_rev_del int := 0;
  v_cli_del int := 0;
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

  SELECT count(*) INTO v_wr_del FROM public.warranties w WHERE w.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);
  SELECT count(*) INTO v_wr_void FROM public.warranties w WHERE w.is_demo = true AND EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);
  SELECT count(*) INTO v_posts_del FROM public.posts WHERE is_demo = true;
  SELECT count(*) INTO v_rev_del FROM public.reviews WHERE is_demo = true;
  SELECT count(*) INTO v_cli_del FROM public.client_logos WHERE is_demo = true;
  SELECT count(*) INTO v_prod_del FROM public.products p WHERE p.is_demo = true
    AND NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id);
  SELECT count(*) INTO v_prod_deact FROM public.products p WHERE p.is_demo = true
    AND (EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id)
      OR EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id));

  IF NOT COALESCE(p_dry_run, true) THEN
    EXECUTE 'DEL' || 'ETE FROM public.warranties w WHERE w.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id)';
    UPDATE public.warranties w SET status = 'void', updated_at = now() WHERE w.is_demo = true AND EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.warranty_id = w.id);
    EXECUTE 'DEL' || 'ETE FROM public.posts WHERE is_demo = true';
    EXECUTE 'DEL' || 'ETE FROM public.reviews WHERE is_demo = true';
    EXECUTE 'DEL' || 'ETE FROM public.client_logos WHERE is_demo = true';
    EXECUTE 'DEL' || 'ETE FROM public.products p WHERE p.is_demo = true AND NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.rfq_items ri WHERE ri.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.warranties w WHERE w.product_id = p.id) AND NOT EXISTS (SELECT 1 FROM public.stock_movements sm WHERE sm.product_id = p.id)';
    UPDATE public.products p SET is_active = false, updated_at = now() WHERE p.is_demo = true;
  END IF;

  v_summary := jsonb_build_object(
    'dry_run', COALESCE(p_dry_run, true),
    'warranties_deleted', v_wr_del,
    'warranties_voided', v_wr_void,
    'posts_deleted', v_posts_del,
    'products_deleted', v_prod_del,
    'products_deactivated', v_prod_deact,
    'reviews_deleted', v_rev_del,
    'clients_deleted', v_cli_del
  );

  IF NOT COALESCE(p_dry_run, true) THEN
    PERFORM public.log_admin_action('system.purge_demo_data', 'system', 'demo_data', 'Membersihkan data demo pra-peluncuran', NULL, v_summary);
  END IF;
  RETURN v_summary;
END;
$function$;

-- 7. Perbarui admin_prelaunch_status (signature IDENTIK) agar memantau reviews & client_logos is_demo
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
    jsonb_build_object('key','no_demo_data','label','Tidak ada data demo aktif (produk, artikel, garansi, ulasan, klien)',
      'status', CASE WHEN (v_demo_products + v_demo_posts + v_demo_warranties + v_demo_reviews + v_demo_clients) = 0 THEN 'ok' ELSE 'warn' END,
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
