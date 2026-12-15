-- =============================================================================
-- Migration 0035: Seed data toko nyata V-com (company_profile & staff_emails)
-- =============================================================================
-- Catatan:
-- - Seluruh nilai di bawah ini dapat diubah kapan saja oleh admin melalui
--   /admin/pengaturan (app_settings).
-- - Menggunakan INSERT ... ON CONFLICT DO NOTHING untuk basis data baru, dan
--   UPDATE bersyarat HANYA bila nilai saat ini masih kosong ({} atau
--   staff_emails = []), sehingga tidak pernah menimpa konfigurasi admin.
-- - Nama badan usaha, NPWP, rekening bank, jam operasional terkonfirmasi, dan
--   koordinat kantor sengaja belum diisi (tetap PLACEHOLDER / null).
-- =============================================================================

INSERT INTO public.app_settings (key, value, is_public)
VALUES (
  'company_profile',
  jsonb_build_object(
    'brandName', 'V-com',
    'companyLegalName', 'PT V-com Solusi Teknologi',
    'email', 'viacomputertangerang@gmail.com',
    'phoneDisplay', '+62 857-1111-7108',
    'officeAddress', 'Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154',
    'streetAddress', 'Jl. Inpres IX RT 05 RW 08 No. 54',
    'addressLocality', 'Tangerang',
    'addressRegion', 'Banten',
    'postalCode', '15154',
    'operatingHours', 'Senin - Jumat, 08.30 - 17.30 WIB',
    'operating_hours', jsonb_build_object(
      'days', jsonb_build_array(1, 2, 3, 4, 5),
      'open', '08:30',
      'close', '17:30',
      'timezone', 'Asia/Jakarta'
    ),
    'whatsappNumber', '6285711117108',
    'officeLatitude', NULL,
    'officeLongitude', NULL
  ),
  true
)
ON CONFLICT (key) DO NOTHING;

-- Isi company_profile bila baris sudah ada tetapi masih objek kosong '{}'
UPDATE public.app_settings
SET value = jsonb_build_object(
  'brandName', 'V-com',
  'companyLegalName', 'PT V-com Solusi Teknologi',
  'email', 'viacomputertangerang@gmail.com',
  'phoneDisplay', '+62 857-1111-7108',
  'officeAddress', 'Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154',
  'streetAddress', 'Jl. Inpres IX RT 05 RW 08 No. 54',
  'addressLocality', 'Tangerang',
  'addressRegion', 'Banten',
  'postalCode', '15154',
  'operatingHours', 'Senin - Jumat, 08.30 - 17.30 WIB',
  'operating_hours', jsonb_build_object(
    'days', jsonb_build_array(1, 2, 3, 4, 5),
    'open', '08:30',
    'close', '17:30',
    'timezone', 'Asia/Jakarta'
  ),
  'whatsappNumber', '6285711117108',
  'officeLatitude', NULL,
  'officeLongitude', NULL
),
updated_at = now()
WHERE key = 'company_profile'
  AND (value IS NULL OR value = '{}'::jsonb);

INSERT INTO public.app_settings (key, value, is_public)
VALUES (
  'notification_settings',
  jsonb_build_object(
    'staff_emails', jsonb_build_array('viacomputertangerang@gmail.com'),
    'events', jsonb_build_object()
  ),
  false
)
ON CONFLICT (key) DO NOTHING;

-- Isi staff_emails bila belum ada satu pun email staf
UPDATE public.app_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{staff_emails}',
  jsonb_build_array('viacomputertangerang@gmail.com'),
  true
),
updated_at = now()
WHERE key = 'notification_settings'
  AND COALESCE(jsonb_array_length(value->'staff_emails'), 0) = 0;
