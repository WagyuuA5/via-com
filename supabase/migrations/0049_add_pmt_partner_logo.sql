-- =============================================================================
-- Migration 0049: Tambahkan Logo Mitra ke-6 PT Putra Mulia Telecommunication (Fase 21)
-- Target project: v-com-id (xxygmrowmxiutzynbojl)
-- Sumber resmi: https://pmt.co.id (https://pmt.co.id/cp/uploads/setting/PMT%20LOGO_1747989937.PNG)
-- =============================================================================

INSERT INTO public.client_logos (name, logo_path, url, sort_order, is_active, is_demo)
SELECT 'PT Putra Mulia Telecommunication', '/images/partners/pmt.webp', 'https://pmt.co.id', 60, true, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_logos
  WHERE archived_at IS NULL
    AND (
      lower(name) IN ('pt putra mulia telecommunication', 'pt putra mulia telecommunication (pmt)', 'pt pmt')
      OR logo_path = '/images/partners/pmt.webp'
    )
);
