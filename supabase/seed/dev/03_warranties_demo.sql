-- =============================================================================
-- DEV SEED ONLY — JANGAN JALANKAN DI PRODUKSI!
-- Data garansi contoh bertanda DEMO-SN-xxxx untuk pengujian lokal & staging.
-- =============================================================================

INSERT INTO public.warranties (product_id, serial_number, start_date, end_date, status, is_demo)
SELECT
  p.id,
  v.serial_number,
  v.start_date,
  v.end_date,
  v.status,
  true
FROM (
  VALUES
    ('lenovo-thinkpad-t14-gen-4', 'DEMO-SN-1001', CURRENT_DATE - 30, CURRENT_DATE + 335, 'active'),
    ('hp-elitebook-840-g10',      'DEMO-SN-1002', CURRENT_DATE - 60, CURRENT_DATE + 305, 'active'),
    ('apple-macbook-pro-14-m3-pro', 'DEMO-SN-9001', CURRENT_DATE - 400, CURRENT_DATE - 35, 'expired')
) AS v(slug, serial_number, start_date, end_date, status)
LEFT JOIN public.products p ON p.slug = v.slug
ON CONFLICT (serial_number) DO NOTHING;
