-- =============================================================================
-- Seed 01: Kategori, 24 Produk Bervariasi (Sewa & Jual), dan Rental Items
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
-- Spesifikasi memakai kunci konsisten: cpu, ram, storage, display, os, weight
-- Tanpa data pribadi atau secret. Idempotent (ON CONFLICT DO NOTHING).
-- =============================================================================

INSERT INTO public.categories (slug, name, sort_order, is_active)
VALUES
  ('laptop-bisnis', 'Laptop Bisnis', 1, true),
  ('laptop-desain-engineering', 'Laptop Desain & Engineering', 2, true),
  ('pc-desktop', 'PC Desktop Korporat', 3, true),
  ('workstation', 'Workstation Performa Tinggi', 4, true),
  ('monitor-aksesori', 'Monitor & Aksesori', 5, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, slug, name, brand, description, specs, images,
  is_for_sale, is_for_rent, sale_price, is_active
)
VALUES
  -- 1-10 (Produk awal + diperbarui kunci specs)
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'lenovo-thinkpad-t14-gen-4',
    'Lenovo ThinkPad T14 Gen 4',
    'Lenovo',
    'Laptop bisnis standar korporat dengan daya tahan tinggi dan keamanan kelas enterprise.',
    '{"cpu":"Intel Core i5-1335U","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inci FHD IPS","os":"Windows 11 Pro","weight":"1.32 kg"}'::jsonb,
    '{}'::text[], true, true, 16500000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'dell-latitude-5440',
    'Dell Latitude 5440',
    'Dell',
    'Laptop kerja harian untuk tim operasional, administrasi, dan proyek skala besar.',
    '{"cpu":"Intel Core i5-1345U","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"14 inci FHD Anti-Glare","os":"Windows 11 Pro","weight":"1.39 kg"}'::jsonb,
    '{}'::text[], true, true, 15900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'hp-elitebook-840-g10',
    'HP EliteBook 840 G10',
    'HP',
    'Laptop eksekutif ramping berbahan aluminium dengan fitur konferensi video jernih.',
    '{"cpu":"Intel Core i7-1355U","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inci WUXGA IPS","os":"Windows 11 Pro","weight":"1.36 kg"}'::jsonb,
    '{}'::text[], true, true, 19800000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'asus-expertbook-b5-b5402',
    'ASUS ExpertBook B5 B5402',
    'ASUS',
    'Laptop bisnis ultra-ringan dengan baterai tahan lama untuk mobilitas tinggi.',
    '{"cpu":"Intel Core i5-1340P","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inci FHD","os":"Windows 11 Pro","weight":"1.25 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'apple-macbook-pro-14-m3-pro',
    'Apple MacBook Pro 14 M3 Pro',
    'Apple',
    'Performa tinggi untuk tim software engineering, UI/UX, dan produksi konten.',
    '{"cpu":"Apple M3 Pro 11-Core","ram":"18GB Unified","storage":"512GB SSD","display":"14.2 inci Liquid Retina XDR","os":"macOS","weight":"1.61 kg"}'::jsonb,
    '{}'::text[], true, true, 32500000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'hp-zbook-fury-16-g10',
    'HP ZBook Fury 16 G10 Mobile Workstation',
    'HP',
    'Mobile workstation untuk CAD, arsitektur 3D, dan pemrosesan data berat.',
    '{"cpu":"Intel Core i7-13700HX","ram":"32GB DDR5","storage":"1TB NVMe SSD","display":"16 inci WUXGA","os":"Windows 11 Pro","weight":"2.40 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'asus-vivobook-pro-15-oled',
    'ASUS Vivobook Pro 15 OLED',
    'ASUS',
    'Laptop layar OLED akurat untuk kebutuhan kreatif dan pembelian langsung.',
    '{"cpu":"Intel Core Ultra 7 155H","ram":"16GB DDR5","storage":"1TB NVMe SSD","display":"15.6 inci 2.8K OLED","os":"Windows 11 Home","weight":"1.80 kg"}'::jsonb,
    '{}'::text[], true, false, 18900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'pc-desktop'),
    'lenovo-thinkcentre-m70q-tiny',
    'Lenovo ThinkCentre M70q Gen 4 Tiny',
    'Lenovo',
    'Mini PC hemat ruang untuk meja kantor, call center, dan pelatihan korporat.',
    '{"cpu":"Intel Core i5-13400T","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"Tanpa Layar (Mini PC)","os":"Windows 11 Pro","weight":"1.25 kg"}'::jsonb,
    '{}'::text[], true, true, 10800000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'workstation'),
    'dell-precision-3660-tower',
    'Dell Precision 3660 Tower Workstation',
    'Dell',
    'Workstation tower untuk rendering, simulasi engineering, dan AI lokal.',
    '{"cpu":"Intel Core i9-13900","ram":"64GB DDR5","storage":"2TB NVMe SSD","display":"Tanpa Layar (Tower)","os":"Windows 11 Pro","weight":"14.8 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'monitor-aksesori'),
    'dell-ultrasharp-u2723qe-27',
    'Dell UltraSharp U2723QE 27 Inch 4K USB-C Hub',
    'Dell',
    'Monitor 4K IPS Black dengan USB-C Power Delivery 90W untuk produktivitas kantor.',
    '{"cpu":"Monitor IPS Black","ram":"-","storage":"-","display":"27 inci 4K UHD","os":"Universal","weight":"6.64 kg"}'::jsonb,
    '{}'::text[], true, true, 8950000, true
  ),
  -- 11-24 (Tambahan Fase 3)
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'lenovo-thinkpad-l14-gen-4',
    'Lenovo ThinkPad L14 Gen 4',
    'Lenovo',
    'Pilihan ekonomis seri ThinkPad untuk deployment ratusan unit di kantor cabang.',
    '{"cpu":"AMD Ryzen 5 PRO 7530U","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"14 inci FHD IPS","os":"Windows 11 Pro","weight":"1.40 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'dell-latitude-7440',
    'Dell Latitude 7440 Ultralight',
    'Dell',
    'Laptop ultrabook magnesium untuk pimpinan divisi dan tim konsultan.',
    '{"cpu":"Intel Core i7-1365U","ram":"16GB LPDDR5","storage":"512GB NVMe SSD","display":"14 inci FHD+ IPS","os":"Windows 11 Pro","weight":"1.06 kg"}'::jsonb,
    '{}'::text[], true, true, 22400000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'hp-probook-440-g10',
    'HP ProBook 440 G10',
    'HP',
    'Laptop bisnis andal untuk staf keuangan, operasional, dan program magang.',
    '{"cpu":"Intel Core i5-1335U","ram":"8GB DDR4","storage":"512GB NVMe SSD","display":"14 inci FHD","os":"Windows 11 Pro","weight":"1.38 kg"}'::jsonb,
    '{}'::text[], true, true, 12900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'acer-travelmate-p4-tmp414',
    'Acer TravelMate P4 14',
    'Acer',
    'Laptop tangguh berstandar MIL-STD-810H untuk tim lapangan dan audit.',
    '{"cpu":"Intel Core i5-1335U","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"14 inci WUXGA IPS","os":"Windows 11 Pro","weight":"1.41 kg"}'::jsonb,
    '{}'::text[], true, false, 13400000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'apple-macbook-air-13-m3',
    'Apple MacBook Air 13 M3',
    'Apple',
    'Laptop tipis tanpa kipas dengan baterai seharian untuk eksekutif dan produk.',
    '{"cpu":"Apple M3 8-Core","ram":"16GB Unified","storage":"512GB SSD","display":"13.6 inci Liquid Retina","os":"macOS","weight":"1.24 kg"}'::jsonb,
    '{}'::text[], true, true, 20900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'lenovo-thinkpad-p16v-gen-1',
    'Lenovo ThinkPad P16v Gen 1',
    'Lenovo',
    'Mobile workstation bertenaga untuk BIM, rendering video, dan data science.',
    '{"cpu":"Intel Core i7-13700H","ram":"32GB DDR5","storage":"1TB NVMe SSD","display":"16 inci WUXGA IPS","os":"Windows 11 Pro","weight":"2.20 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'dell-precision-5680',
    'Dell Precision 5680 Workstation',
    'Dell',
    'Workstation portabel layar 16 inci OLED/FHD+ dengan GPU RTX Ada Generation.',
    '{"cpu":"Intel Core i7-13800H","ram":"32GB LPDDR5","storage":"1TB NVMe SSD","display":"16 inci FHD+","os":"Windows 11 Pro","weight":"1.91 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'apple-macbook-pro-16-m3-max',
    'Apple MacBook Pro 16 M3 Max',
    'Apple',
    'Performa maksimal untuk kompilasi besar, LLM lokal, dan produksi video 4K/8K.',
    '{"cpu":"Apple M3 Max 14-Core","ram":"36GB Unified","storage":"1TB SSD","display":"16.2 inci Liquid Retina XDR","os":"macOS","weight":"2.14 kg"}'::jsonb,
    '{}'::text[], true, false, 54900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'pc-desktop'),
    'dell-optiplex-7010-micro',
    'Dell OptiPlex 7010 Micro Form Factor',
    'Dell',
    'PC desktop micro hemat energi untuk ruang kerja modern dan front-office.',
    '{"cpu":"Intel Core i5-13500T","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"Tanpa Layar (Micro PC)","os":"Windows 11 Pro","weight":"1.09 kg"}'::jsonb,
    '{}'::text[], true, true, 11200000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'pc-desktop'),
    'hp-pro-mini-400-g9',
    'HP Pro Mini 400 G9 Desktop',
    'HP',
    'Mini desktop fleksibel dengan dukungan multi-display untuk operasional kantor.',
    '{"cpu":"Intel Core i5-13500T","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"Tanpa Layar (Mini PC)","os":"Windows 11 Pro","weight":"1.42 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'pc-desktop'),
    'asus-expertcenter-d7-sff',
    'ASUS ExpertCenter D7 Small Form Factor',
    'ASUS',
    'Desktop SFF ringkas dengan kemudahan ekspansi RAM dan penyimpanan.',
    '{"cpu":"Intel Core i7-13700","ram":"16GB DDR4","storage":"1TB NVMe SSD","display":"Tanpa Layar (SFF)","os":"Windows 11 Pro","weight":"5.00 kg"}'::jsonb,
    '{}'::text[], true, false, 14500000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'workstation'),
    'lenovo-thinkstation-p3-tower',
    'Lenovo ThinkStation P3 Tower',
    'Lenovo',
    'Workstation tower sertifikasi ISV untuk AutoCAD, Revit, dan SolidWorks.',
    '{"cpu":"Intel Core i7-13700","ram":"32GB DDR5","storage":"1TB NVMe SSD","display":"Tanpa Layar (Tower)","os":"Windows 11 Pro","weight":"13.6 kg"}'::jsonb,
    '{}'::text[], false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'monitor-aksesori'),
    'lg-ultrafine-27up850n-4k',
    'LG UltraFine 27UP850N 27 Inch 4K USB-C',
    'LG',
    'Monitor 4K DCI-P3 95% dengan konektivitas USB-C satu kabel untuk Mac dan Windows.',
    '{"cpu":"Monitor IPS 4K","ram":"-","storage":"-","display":"27 inci 4K UHD","os":"Universal","weight":"5.90 kg"}'::jsonb,
    '{}'::text[], true, true, 6850000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'monitor-aksesori'),
    'lenovo-thinkvision-p24h-30',
    'Lenovo ThinkVision P24h-30 23.8 Inch QHD',
    'Lenovo',
    'Monitor QHD ergonomis dengan port RJ45 dan USB-C hub untuk meja kerja fleksibel.',
    '{"cpu":"Monitor IPS QHD","ram":"-","storage":"-","display":"23.8 inci QHD","os":"Universal","weight":"5.70 kg"}'::jsonb,
    '{}'::text[], true, false, 4650000, true
  )
ON CONFLICT (slug) DO UPDATE SET
  specs = EXCLUDED.specs;

INSERT INTO public.rental_items (
  product_id, stock_total, stock_available, price_per_day, price_per_month, min_qty, min_duration_days
)
VALUES
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkpad-t14-gen-4'), 120, 95, 45000, 650000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-latitude-5440'), 100, 82, 42000, 620000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-elitebook-840-g10'), 80, 64, 55000, 780000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'asus-expertbook-b5-b5402'), 60, 50, 40000, 590000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'apple-macbook-pro-14-m3-pro'), 40, 28, 120000, 1650000, 3, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-zbook-fury-16-g10'), 25, 4, 135000, 1850000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkcentre-m70q-tiny'), 150, 130, 32000, 450000, 10, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-precision-3660-tower'), 20, 15, 150000, 2100000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-ultrasharp-u2723qe-27'), 90, 75, 25000, 320000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkpad-l14-gen-4'), 140, 110, 36000, 520000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-latitude-7440'), 45, 3, 62000, 890000, 3, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-probook-440-g10'), 110, 88, 34000, 490000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'apple-macbook-air-13-m3'), 50, 35, 85000, 1190000, 3, 30),
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkpad-p16v-gen-1'), 30, 19, 125000, 1750000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-precision-5680'), 20, 0, 145000, 1950000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-optiplex-7010-micro'), 100, 74, 33000, 460000, 10, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-pro-mini-400-g9'), 80, 60, 32000, 450000, 10, 30),
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkstation-p3-tower'), 15, 4, 140000, 1900000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'lg-ultrafine-27up850n-4k'), 60, 42, 22000, 290000, 5, 30)
ON CONFLICT (product_id) DO NOTHING;

-- Stok jual (stock_sale) untuk produk B2C (khusus dev)
UPDATE public.products
SET stock_sale = CASE
  WHEN slug = 'apple-macbook-pro-16-m3-max' THEN 0
  WHEN slug = 'dell-latitude-7440' THEN 3
  ELSE 15
END
WHERE is_for_sale = true;
