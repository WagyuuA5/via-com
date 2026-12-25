-- =============================================================================
-- Migration 0047: Nonaktifkan Fitur Ulasan/Testimoni & Daftar Mitra Sewa Resmi (Fase 20)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- 1. Tabel public.reviews & public.testimonials TIDAK di-drop; kunci seluruh
--    policy RLS (USING false), cabut hak tabel, dan cabut hak EXECUTE 7 RPC
--    dari PUBLIC, anon, dan authenticated.
-- 2. Sembunyikan/arsipkan seluruh baris contoh pada reviews & client_logos
--    (penghapusan permanen baris is_demo dilakukan pemilik lewat /admin/peluncuran).
-- 3. Daftarkan 2 mitra sewa resmi (PT Surge & PT Persada) di public.client_logos.
-- =============================================================================

-- 1. Kunci RLS & cabut hak tabel pada public.reviews dan public.testimonials (tanpa DROP TABLE)
ALTER POLICY reviews_owner_select ON public.reviews USING (false);
ALTER POLICY reviews_admin_select ON public.reviews USING (false);
REVOKE ALL ON TABLE public.reviews FROM PUBLIC, anon, authenticated;

ALTER POLICY testimonials_select_anon ON public.testimonials USING (false);
ALTER POLICY testimonials_select ON public.testimonials USING (false);
REVOKE ALL ON TABLE public.testimonials FROM PUBLIC, anon, authenticated;

-- 2. Cabut hak EXECUTE pada seluruh 7 RPC ulasan & testimoni dari PUBLIC, anon, authenticated
REVOKE ALL ON FUNCTION public.list_approved_reviews(boolean, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_review(text, integer, text, text, text, text, boolean, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_own_review(uuid, integer, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_own_review(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_moderate_review(uuid, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_upsert_testimonial(uuid, text, text, text, text, text, integer, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_archive_testimonial(uuid) FROM PUBLIC, anon, authenticated;

-- 3. Arsipkan/sembunyikan ulasan contoh & klien contoh agar 0 tampil di mana pun
UPDATE public.reviews
SET status = 'hidden',
    is_featured = false,
    updated_at = now()
WHERE is_demo = true;

UPDATE public.client_logos
SET is_active = false,
    archived_at = COALESCE(archived_at, now()),
    updated_at = now()
WHERE is_demo = true;

-- 4. Tanam 2 mitra sewa resmi (PT Surge & PT Persada) bila belum terdaftar
INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Surge', '/images/logo-surge.png', NULL, 10, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE lower(name) = 'pt surge' AND archived_at IS NULL
);

INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Persada', '/images/logo-persada.png', NULL, 20, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE lower(name) = 'pt persada' AND archived_at IS NULL
);
