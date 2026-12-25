-- ==========================================================================
-- Migration 0046: Rebrand Nama Usaha Resmi ke "Via Computama" (Fase 19)
-- Target Supabase project: v-com-id (xxygmrowmxiutzynbojl)
-- Memperbarui nama merek & nama usaha di app_settings tanpa mengubah email,
-- alamat kantor, nomor telepon, atau nama listing Google Maps ("ViaComputer").
-- ==========================================================================

UPDATE public.app_settings
SET value = jsonb_set(
      jsonb_set(
        COALESCE(value, '{}'::jsonb),
        '{brandName}',
        '"Via Computama"'::jsonb,
        true
      ),
      '{companyLegalName}',
      CASE
        WHEN COALESCE(value->>'companyLegalName', '') IN ('', 'Via Computer', 'V-com', 'PT V-com Solusi Teknologi')
          THEN '"Via Computama"'::jsonb
        ELSE to_jsonb(value->>'companyLegalName')
      END,
      true
    ),
    updated_at = now()
WHERE key = 'company_profile';

UPDATE public.app_settings
SET value = replace(value::text, '"Via Computer"', '"Via Computama"')::jsonb,
    updated_at = now()
WHERE key IN ('commerce_settings', 'whatsapp_contacts')
  AND value::text LIKE '%"Via Computer"%';
