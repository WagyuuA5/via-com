-- =============================================================================
-- Seed 01: Kategori, 10 Produk Contoh (Sewa & Jual), dan Rental Items
-- Project: v-com-id (ref: xxygmrowmxiutzynbojl)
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
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'lenovo-thinkpad-t14-gen-4',
    'Lenovo ThinkPad T14 Gen 4',
    'Lenovo',
    'Laptop bisnis standar korporat dengan daya tahan tinggi dan keamanan kelas enterprise.',
    '{"cpu":"Intel Core i5-1335U","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inch FHD IPS","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    true, true, 16500000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'dell-latitude-5440',
    'Dell Latitude 5440',
    'Dell',
    'Laptop kerja harian untuk tim operasional, administrasi, dan proyek skala besar.',
    '{"cpu":"Intel Core i5-1345U","ram":"16GB DDR4","storage":"512GB NVMe SSD","display":"14 inch FHD Anti-Glare","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    true, true, 15900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'hp-elitebook-840-g10',
    'HP EliteBook 840 G10',
    'HP',
    'Laptop eksekutif ramping berbahan aluminium dengan fitur konferensi video jernih.',
    '{"cpu":"Intel Core i7-1355U","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inch WUXGA IPS","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    true, true, 19800000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-bisnis'),
    'asus-expertbook-b5-b5402',
    'ASUS ExpertBook B5 B5402',
    'ASUS',
    'Laptop bisnis ultra-ringan dengan baterai tahan lama untuk mobilitas tinggi.',
    '{"cpu":"Intel Core i5-1340P","ram":"16GB DDR5","storage":"512GB NVMe SSD","display":"14 inch FHD","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'apple-macbook-pro-14-m3-pro',
    'Apple MacBook Pro 14 M3 Pro',
    'Apple',
    'Performa tinggi untuk tim software engineering, UI/UX, dan produksi konten.',
    '{"cpu":"Apple M3 Pro 11-Core","ram":"18GB Unified","storage":"512GB SSD","display":"14.2 inch Liquid Retina XDR","os":"macOS"}'::jsonb,
    '{}'::text[],
    true, true, 32500000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'hp-zbook-fury-16-g10',
    'HP ZBook Fury 16 G10 Mobile Workstation',
    'HP',
    'Mobile workstation untuk CAD, arsitektur 3D, dan pemrosesan data berat.',
    '{"cpu":"Intel Core i7-13700HX","ram":"32GB DDR5","storage":"1TB NVMe SSD","gpu":"NVIDIA RTX 2000 Ada 8GB","display":"16 inch WUXGA","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'laptop-desain-engineering'),
    'asus-vivobook-pro-15-oled',
    'ASUS Vivobook Pro 15 OLED',
    'ASUS',
    'Laptop layar OLED akurat untuk kebutuhan kreatif dan pembelian langsung.',
    '{"cpu":"Intel Core Ultra 7 155H","ram":"16GB DDR5","storage":"1TB NVMe SSD","gpu":"NVIDIA GeForce RTX 4050 6GB","display":"15.6 inch 2.8K OLED","os":"Windows 11 Home"}'::jsonb,
    '{}'::text[],
    true, false, 18900000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'pc-desktop'),
    'lenovo-thinkcentre-m70q-tiny',
    'Lenovo ThinkCentre M70q Gen 4 Tiny',
    'Lenovo',
    'Mini PC hemat ruang untuk meja kantor, call center, dan pelatihan korporat.',
    '{"cpu":"Intel Core i5-13400T","ram":"16GB DDR4","storage":"512GB NVMe SSD","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    true, true, 10800000, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'workstation'),
    'dell-precision-3660-tower',
    'Dell Precision 3660 Tower Workstation',
    'Dell',
    'Workstation tower untuk rendering, simulasi engineering, dan AI lokal.',
    '{"cpu":"Intel Core i9-13900","ram":"64GB DDR5","storage":"2TB NVMe SSD","gpu":"NVIDIA RTX 4000 Ada 20GB","os":"Windows 11 Pro"}'::jsonb,
    '{}'::text[],
    false, true, NULL, true
  ),
  (
    (SELECT id FROM public.categories WHERE slug = 'monitor-aksesori'),
    'dell-ultrasharp-u2723qe-27',
    'Dell UltraSharp U2723QE 27 Inch 4K USB-C Hub',
    'Dell',
    'Monitor 4K IPS Black dengan USB-C Power Delivery 90W untuk produktivitas kantor.',
    '{"panel":"27 inch 4K UHD IPS Black","ports":"USB-C 90W, HDMI, DP, RJ45","refresh_rate":"60Hz"}'::jsonb,
    '{}'::text[],
    true, true, 8950000, true
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.rental_items (
  product_id, stock_total, stock_available, price_per_day, price_per_month, min_qty, min_duration_days
)
VALUES
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkpad-t14-gen-4'), 120, 95, 45000, 650000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-latitude-5440'), 100, 82, 42000, 620000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-elitebook-840-g10'), 80, 64, 55000, 780000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'asus-expertbook-b5-b5402'), 60, 50, 40000, 590000, 5, 30),
  ((SELECT id FROM public.products WHERE slug = 'apple-macbook-pro-14-m3-pro'), 40, 28, 120000, 1650000, 3, 30),
  ((SELECT id FROM public.products WHERE slug = 'hp-zbook-fury-16-g10'), 25, 18, 135000, 1850000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'lenovo-thinkcentre-m70q-tiny'), 150, 130, 32000, 450000, 10, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-precision-3660-tower'), 20, 15, 150000, 2100000, 2, 30),
  ((SELECT id FROM public.products WHERE slug = 'dell-ultrasharp-u2723qe-27'), 90, 75, 25000, 320000, 5, 30)
ON CONFLICT (product_id) DO NOTHING;
