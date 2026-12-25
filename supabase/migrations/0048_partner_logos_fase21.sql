-- =============================================================================
-- Migration 0048: Daftar Resmi 5 Logo Mitra Beranda (Fase 21)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- Catatan:
-- - Memperbarui baris PT Persada dan PT Surge dari Fase 20 ke aset resmi
--   transparan di /images/partners/*.webp tanpa menduplikasi baris.
-- - Menambahkan PT Bach Multi Global Tbk, PT Huawei Tech Investment, dan
--   iForte (PT Iforte Solusi Infotek).
-- - Mitra ke-6 (PT PMT) berstatus PENDING menunggu konfirmasi nama lengkap &
--   domain resmi dari pemilik, sehingga belum dimasukkan.
-- =============================================================================

-- 1. Perbarui baris Persada yang sudah ada (atau masukkan bila belum ada)
UPDATE public.client_logos
SET name = 'PT Personel Alih Daya Tbk (Persada)',
    logo_path = '/images/partners/persada.webp',
    url = 'https://www.persada.id',
    sort_order = 10,
    is_active = true,
    is_demo = false,
    archived_at = NULL,
    updated_at = now()
WHERE archived_at IS NULL
  AND lower(name) IN ('pt persada', 'pt personel alih daya tbk (persada)');

INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Personel Alih Daya Tbk (Persada)', '/images/partners/persada.webp', 'https://www.persada.id', 10, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND logo_path = '/images/partners/persada.webp'
);

-- 2. Tanam PT Bach Multi Global Tbk
INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Bach Multi Global Tbk', '/images/partners/bach-multi-global.webp', 'https://bachgroup.co.id', 20, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND (lower(name) = 'pt bach multi global tbk' OR logo_path = '/images/partners/bach-multi-global.webp')
);

-- 3. Tanam PT Huawei Tech Investment
INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Huawei Tech Investment', '/images/partners/huawei.webp', 'https://www.huawei.com', 30, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND (lower(name) = 'pt huawei tech investment' OR logo_path = '/images/partners/huawei.webp')
);

-- 4. Perbarui baris Surge yang sudah ada (atau masukkan bila belum ada)
UPDATE public.client_logos
SET name = 'Surge (PT Solusi Sinergi Digital Tbk)',
    logo_path = '/images/partners/surge.webp',
    url = 'https://www.surge.co.id',
    sort_order = 40,
    is_active = true,
    is_demo = false,
    archived_at = NULL,
    updated_at = now()
WHERE archived_at IS NULL
  AND lower(name) IN ('pt surge', 'surge (pt solusi sinergi digital tbk)');

INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'Surge (PT Solusi Sinergi Digital Tbk)', '/images/partners/surge.webp', 'https://www.surge.co.id', 40, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND logo_path = '/images/partners/surge.webp'
);

-- 5. Tanam iForte (PT Iforte Solusi Infotek)
INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'iForte (PT Iforte Solusi Infotek)', '/images/partners/iforte.webp', 'https://www.iforte.id', 50, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND (lower(name) = 'iforte (pt iforte solusi infotek)' OR logo_path = '/images/partners/iforte.webp')
);
