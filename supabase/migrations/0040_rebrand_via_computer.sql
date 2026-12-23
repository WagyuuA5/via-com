-- ==========================================================================
-- Migration 0040: Rebrand ke "Via Computer" & Pembaruan Alamat Resmi (Fase 14)
-- Target Supabase project: v-com-id (xxygmrowmxiutzynbojl)
-- Memperbarui app_settings.company_profile tanpa menghapus nilai yang sudah
-- diisi pemilik (kecuali nama lama V-com / PT V-com Solusi Teknologi & alamat lama).
-- ==========================================================================

UPDATE public.app_settings
SET value = jsonb_set(
      jsonb_set(
        jsonb_set(
          COALESCE(value, '{}'::jsonb),
          '{brandName}',
          '"Via Computer"'::jsonb,
          true
        ),
        '{companyLegalName}',
        '"Via Computer"'::jsonb,
        true
      ),
      '{officeAddress}',
      '"Jl. Inpres XI No. 54, RT 05/RW 08, Larangan, Kota Tangerang, Banten 15154"'::jsonb,
      true
    ),
    updated_at = now()
WHERE key = 'company_profile';
